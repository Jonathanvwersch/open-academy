# Eigenvalues and singular value decomposition

| Passage | Occurrence in eigen-svd.yaml | Evidence and scope |
|---|---|---|
| SVD-L1 | objective, recap, where_this_fits, eig-stretch-directions.tldr/explain/worked, summary 1 | For a real square matrix, Av=λv with v nonzero is unchanged by nonzero rescaling of v. Multiplying the rows (2,1),(1,2) by (1,1),(1,−1),(1,0) yields (3,3),(1,−1),(2,1). Swapping coordinates reverses the second vector. Inspected the rendered eigen-directions SVG and accessible labels against these endpoints. [Strang §7.1 p. 381](https://math.mit.edu/classes/18.095/2016IAP/lec2/ila5_94.pdf) |
| SVD-L2 | eig-find-eigenvalues.tldr/explain/worked, summary 2 | det(A−λI) expands to λ²−(a+d)λ+ad−bc. The example roots are 3,1, and substituting both gives y=x and y=−x. diag(3,−1) gives roots 3,−1. Quarter-turn has λ²+1=0 and no real direction. These checks use real 2×2 matrices. |
| SVD-L3 | eig-svd-three-moves.tldr/explain/worked, summary 3 | §7.1 pp. 381–386 constructs full orthogonal bases, rectangular diagonal matrix and AᵀA eigenvalues. For the worked B, BᵀB has rows (52,36),(36,73), eigenvalues 100,25, and B maps the displayed orthonormal inputs to (0,10),(−5,0). Recombining the two outer products gives B. The rendered four-panel SVG and its accessible text track the axes, lengths, and last turn; its scale change is labeled. [Strang §7.1](https://math.mit.edu/classes/18.095/2016IAP/lec2/ila5_94.pdf) |
| SVD-L4 | eig-low-rank.tldr/explain/worked, summary 4 | The spectral-norm theorem on slide 16 proves optimality using the nullspace on the k+1 leading directions. The retained matrix has rows (0,0),(6,8); subtracting leaves (4,−3),(0,0), whose only nonzero singular value is 5. The last SVG and its description place the extremal red error between (−5,0) and the origin. Reducing the omitted stretch to 0.5 reduces the maximum accordingly. Absorbing singular values into columns requires k(m+n) entries, 16,000 for rank 8 and 1000×1000. [Low rank approximations, slide 16](https://math.mit.edu/~gs/linearalgebra/ila6/SVD_Slides.pdf#page=16) |

## Interactive caption and dynamic description

The custom eigen-directions figcaption describes one transition from the selected input to its image and distinguishes the fixed grey input from the transformed blue grid. Executed eigenTransform from the learner component at progress 0, 0.5 and 1. For (1,1) the midpoint and endpoint are (2,2) and (3,3); (1,−1) stays fixed; (1,0) passes through (1.5,.5) to (2,1). Those endpoints and directions match all three selectable result captions and their dynamic SVG descriptions. The playback callback caps progress at 1 and stops there.

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/eigen-svd.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A(1,1)=3(1,1) for A=(2,1;1,2). In A=UΣVᵀ the orthogonal factors preserve length and the nonnegative singular values scale the singular directions.

- Opening L13 (“An eigenvector of a square matrix is a nonzero…”) → eig-stretch-directions, L28 (“A square matrix has as many rows as columns, so its input and…”).
- Opening L15 (“The singular value decomposition, or SVD,…”) → eig-svd-three-moves, L210 (“The singular value decomposition (SVD) writes a real matrix as…”).
- Recap L7, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).
- Recap L9, orthogonality-projections. For square Q with orthonormal columns, (Qx)ᵀQx=xᵀx. Thus Q preserves Euclidean lengths and its inverse is Qᵀ. [Prerequisite lesson](../../../content/lessons/orthogonality-projections.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| eig-stretch-directions | L22 → L28, L23 → L28, L24 → L30 | L39, Three grey input arrows and the blue arrows the matrix with rows (2,… (visible labels include (1, 1), (1, 0), y) |
| eig-find-eigenvalues | L89 → L95, L90 → L118, L91 → L95 | No embedded SVG |
| eig-svd-three-moves | L204 → L275, L205 → L210, L206 → L210 | L222, Four panels, read across the top row then the bottom row. One: a… (visible labels include 1. Inputs, 5, Last two panels use a…) |
| eig-low-rank | L331 → L337, L332 → L353, L333 → L353 | L360, Outputs for unit inputs. B traces the grey ellipse, reaching 10 up… (visible labels include Bv₁ = B₁v₁= (0, 10), 5, outputs of B₁) |
