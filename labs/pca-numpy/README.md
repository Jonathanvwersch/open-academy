# PCA from scratch

Implement the TODOs in `work/pca.py`. Examples are rows, features are columns.
All data generation, image output and result serialization are provided.
The data has 160 images with 64 pixels each. It is generated offline with seed 17.

From the repository root:

```bash
python3 -m pip install -r labs/pca-numpy/requirements.txt
python3 labs/pca-numpy/setup.py
# edit labs/pca-numpy/work/pca.py
python3 labs/verify.py pca-numpy
python3 labs/pca-numpy/preview.py
```

Setup refuses to overwrite existing work. The verifier writes
`labs/pca-numpy/work/results.json`, including when checks fail.
Upload that file at `/projects/pca-numpy`.

## Function contracts

- `centre(X)`: return `(Xc, mean)` with a mean per feature.
- `covariance(Xc)`: return `Xc.T @ Xc / (n - 1)`. Reject fewer than two rows.
- `eigen_pca(C, k=None)`: write power iteration with deflation to return the
  top `k` eigenvalues in descending order and their matching orthonormal columns.
  Omit `k` to get the full spectrum; accept integers from zero to the feature
  count and raise `ValueError` otherwise.
- `svd_pca(Xc)`: apply your eigensolver to `Xc.T @ Xc` for the leading
  `min(n, d)` eigenpairs. The unit columns are the right singular vectors,
  and the square roots of their eigenvalues (clipped at zero for roundoff)
  are the singular values. Return their squares divided by `n - 1` and
  the same unit columns.
- `direction_agreement(V, W)`: absolute dot products of matching unit columns.
  A sign flip gives the same PCA direction. Repeated eigenvalues may also
  rotate their shared space; the public direction comparison uses distinct values.
- `project(Xc, V, k)`: keep the leading `k` columns, including zero columns.
  Reject noninteger or out-of-range `k` with `ValueError`.
- `reconstruct(Z, V, mean)`: map back through the retained directions and restore the mean.
- `reconstruction_error(X, reconstructed)`: average squared difference per entry.
- `explained_variance(values)`: clip negative roundoff, divide by the total,
  and return zeros for a zero total.

Inputs are finite, nonempty two-dimensional arrays with compatible shapes,
except that projected coordinates may have zero columns. Covariance needs
at least two rows. You do not need to write general input validation beyond
the stated row-count and k checks.

## Power iteration with deflation

1. Copy the covariance into a working matrix `R`. For each direction, start
   with a seeded random vector. Remove its components along previously found
   unit columns `Q` using `v - Q @ (Q.T @ v)`, then normalise it.
2. Multiply by `R` and remove the previous directions from the product
   `w` too. Repeatedly set `v = w / sqrt(sum(w*w))` to amplify the direction
   with the largest remaining variance. Stop when the residual
   `w - (v @ w) * v` is small, or when you hit an iteration limit. A tiny
   product needs no normalisation: keep the current unit vector as a
   remaining zero-variance direction. Scale the tolerance to the input matrix.
3. Estimate the current eigenvalue as `lam = v @ R @ v`. Save it with `v`,
   then subtract `lam * v[:, None] * v[None, :]` from `R` (deflation).
   This removes that direction's variance so the next iteration can find
   the next direction. Sort the final eigenpairs together.

Use NumPy for arrays and arithmetic; write the iteration and deflation yourself.
The public checks use an independent eigensolver in the test code.

## Inspect the output

Open `work/reconstructions.pgm` in an image viewer. Rows show eight originals,
then reconstructions with k=0, 1, 2, 3 and 8. Display values are clipped to
[0, 1]. Error calculations use the original real-valued arrays.

The verifier sweeps k=0, 1, 2, 3, 8 and 64. Three components should retain
more than 0.98 of variance with average squared pixel error below 0.0002.
The reference gives about 0.9937 and 0.000093 respectively.
At k=64 reconstruction should be exact up to floating point roundoff.
Checks use independent small matrices to isolate mistakes in each function.

## Checker fixtures

`_solution/pca.py` is the reference. `_solution/buggy.py` forgets to centre.
Run either with `--implementation PATH`; use `--output PATH` to preserve results.
The buggy version fails `test_centre` and the image compression check.
The untouched starter fails all nine checks with actionable TODO messages.

NumPy and PyYAML use the same major-version bounds as the existing labs.
The verifier and preview only require NumPy. No network access is needed
after dependencies are installed.
