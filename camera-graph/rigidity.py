"""Rebuild rigidity.json from the published ETH3D Meadow data.js. Requires NumPy.

Run python rigidity.py from any directory. Camera and edge indices are zero-based.
"""

import json
from pathlib import Path
import re

import numpy as np


DIRECTORY = Path(__file__).resolve().parent


def read_geometry():
    """Read only the three literal JSON arrays; do not execute the JavaScript."""
    source = (DIRECTORY / "data.js").read_text(encoding="utf-8")
    decoder = json.JSONDecoder()
    arrays = []
    for key in ("centers", "edges", "graphs"):
        match = re.search(r"^\s*" + key + r":\s*", source, re.MULTILINE)
        if not match:
            raise ValueError(f"Missing data.js array: {key}")
        value, _ = decoder.raw_decode(source, match.end())
        arrays.append(np.asarray(value))
    centers, edges, graphs = arrays
    if centers.shape != (14, 3) or graphs.shape != (2, 38):
        raise ValueError("Expected two 38-edge graphs over the same 14 cameras")
    if edges.ndim != 2 or edges.shape[1] != 2 or edges.min() < 0 or edges.max() >= len(centers):
        raise ValueError("Invalid camera index in the edge list")
    if graphs.min() < 0 or graphs.max() >= len(edges) or any(len(set(graph)) != 38 for graph in graphs):
        raise ValueError("Invalid or repeated edge in a camera graph")
    return centers, edges, graphs


def normalize(centers):
    centered = centers - centers.mean(axis=0)
    radius = np.sqrt(np.sum(centered**2) / len(centered))
    if not np.isfinite(radius) or radius <= 0:
        raise ValueError("Expected finite centers with nonzero RMS radius")
    return centered / radius


def bearing_jacobians(centers, edges):
    """Return a 3 x 3N derivative per edge and an orthonormal gauge-free basis."""
    count = len(centers)
    gauges = np.column_stack((np.tile(np.eye(3), (count, 1)), centers.ravel()))
    basis = np.linalg.qr(gauges, mode="complete")[0][:, 4:]
    blocks = np.zeros((len(edges), 3, count * 3))
    for edge, (left, right) in enumerate(edges):
        displacement = centers[right] - centers[left]
        length = np.linalg.norm(displacement)
        if length == 0:
            raise ValueError(f"Coincident cameras in edge {edge}")
        bearing = displacement / length
        derivative = (np.eye(3) - np.outer(bearing, bearing)) / length
        blocks[edge, :, 3 * left:3 * left + 3] = -derivative
        blocks[edge, :, 3 * right:3 * right + 3] = derivative

    # Translation and scale cannot be recovered from absolute pairwise directions.
    np.testing.assert_allclose(blocks @ gauges, 0, atol=1e-11)
    return blocks @ basis, basis


def analyze(projected, basis, edge_ids, removed_edge=None):
    jacobian = projected[edge_ids].reshape(-1, basis.shape[1])
    _, singular, right = np.linalg.svd(jacobian, full_matrices=False)
    tolerance = max(jacobian.shape) * np.finfo(float).eps * singular[0]
    singular[singular <= tolerance] = 0
    rank = np.count_nonzero(singular)
    rms_percent = camera_percent = None
    if rank == basis.shape[1]:
        # The row blocks lie in the tangent planes, so independent isotropic tangent
        # errors have the same fitted covariance as ambient white errors in this SVD.
        factor = (basis @ right.T) * (np.deg2rad(1) / singular)
        camera_variance = np.sum(factor.reshape(-1, 3, rank)**2, axis=(1, 2))
        rms_percent = float(100 * np.sqrt(camera_variance.mean()))
        camera_percent = (100 * np.sqrt(camera_variance)).tolist()
    return {
        "removedEdge": None if removed_edge is None else int(removed_edge),
        "rank": int(rank),
        "singularValues": singular.tolist(),
        "rmsPercent": rms_percent,
        "cameraRmsPercent": camera_percent,
    }


def build():
    centers, edges, graphs = read_geometry()
    normalized = normalize(centers)
    # Translation and positive rescaling of the input have no effect on the output geometry.
    np.testing.assert_allclose(normalize(3 * centers + [4, -7, 2]), normalized, atol=1e-14)
    projected, basis = bearing_jacobians(normalized, edges)
    output = []
    for name, graph in zip(("stable", "sensitive"), graphs):
        baseline = analyze(projected, basis, graph)
        removals = []
        for removed_edge in graph:
            result = analyze(projected, basis, graph[graph != removed_edge], removed_edge)
            # Removing observations can only decrease singular values and increase full-rank variance.
            assert result["rank"] <= baseline["rank"]
            assert np.all(np.asarray(result["singularValues"]) <= np.asarray(baseline["singularValues"]) + 1e-10)
            if result["rmsPercent"] is not None:
                assert np.all(np.asarray(result["cameraRmsPercent"]) + 1e-10 >= baseline["cameraRmsPercent"])
            removals.append(result)
        output.append({"name": name, "baseline": baseline, "removals": removals})
    # Isolating a camera forces a true ambiguity beyond the four gauge directions.
    disconnected = graphs[0][np.all(edges[graphs[0]] != 0, axis=1)]
    degenerate = analyze(projected, basis, disconnected)
    assert degenerate["rank"] < basis.shape[1] and degenerate["singularValues"][-1] == 0
    assert degenerate["rmsPercent"] is None and degenerate["cameraRmsPercent"] is None
    return {
        "metadata": {
            "geometry": "data.js centers and edge indices; centered and scaled to unit RMS camera radius.",
            "edgeIds": "Zero-based indices into data.edges; removals follow data.graphs order.",
            "operator": "Derivative of a unit bearing: (I - b b^T) (dx_j - dx_i) / distance(i,j).",
            "gauge": "Three translations and one scale are removed using an orthonormal basis; rotations are observable in this fixed frame.",
            "spectrum": "38 descending singular values of the projected normalized bearing derivative, in radians per unit normalized displacement. Distinct from the archived sigma in data.js.",
            "rankTolerance": "max(3 * retained edges, 38) * float64 epsilon * largest singular value; singular values below or equal to it are stored as zero.",
            "noise": "Independent zero-mean tangent-plane direction errors, standard deviation 1 degree (pi/180 radians) per orthonormal tangent component per retained edge.",
            "prediction": "First-order least-squares covariance in the fixed gauge. Percent of reference RMS radius: 100 sqrt(trace(C)/14) for the graph, 100 sqrt(trace(C_ii)) per camera. Both are null if rank is below 38.",
        },
        "graphs": output,
    }


if __name__ == "__main__":
    result = build()
    destination = DIRECTORY / "rigidity.json"
    destination.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
    for graph in result["graphs"]:
        observed_rank = [case["rank"] for case in graph["removals"]]
        print(f"{graph['name']}: baseline rank {graph['baseline']['rank']}, "
              f"baseline RMS {graph['baseline']['rmsPercent']:.4f}%, "
              f"single-edge removal ranks {min(observed_rank)}–{max(observed_rank)}")
