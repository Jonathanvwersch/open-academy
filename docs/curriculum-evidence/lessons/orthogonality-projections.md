# orthogonality-projections

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/orthogonality-projections.yaml) · [Goodfellow, Bengio and Courville, §§2.6 and 2.9](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, opening L8 | Ax is a column combination. For a linear subspace residual orthogonality yields minimum Euclidean distance, including zero distance for points in it. The squared singular values of a real matrix are the eigenvalues of AᵀA. |
| orth-line-projection, TLDR L21, L22, L23, explanation L25, L58, worked L76, figures and accessible descriptions L34 | The coefficient (6×7+8×1)/(36+64)=.5 gives p=(3,4). Residual (4,−3) has dot product zero with (6,8). Pythagoras makes the pictured alternative (1.5,2) strictly farther away. |
| orth-orthogonal-matrices, TLDR L126, L127, L128, explanation L130, L157, L227, worked L199, figures and accessible descriptions L137 | (.6,.8) and (−.8,.6) have squared norm one and dot product zero, as depicted. For square Q this gives QᵀQ=I and Q⁻¹=Qᵀ. The unnormalized 3–4 columns give MᵀM=25I. |
| orth-least-squares, TLDR L251, L252, L253, explanation L255, L267, L283, L376, worked L312, figures and accessible descriptions L288 | At times −1,0,1 the line 2+.5t leaves residuals −.5,1,−.5 shown in red. Their sum and their time-weighted sum vanish, giving normal equations and SSE 1.5. Equal times collapse the two model columns onto one direction, making the prediction unique but coefficients nonunique. |
| Summary bullet 1, L405 | The coefficient (6×7+8×1)/(36+64)=.5 gives p=(3,4). Residual (4,−3) has dot product zero with (6,8). Pythagoras makes the pictured alternative (1.5,2) strictly farther away. |
| Summary bullet 2, L406 | (.6,.8) and (−.8,.6) have squared norm one and dot product zero, as depicted. For square Q this gives QᵀQ=I and Q⁻¹=Qᵀ. The unnormalized 3–4 columns give MᵀM=25I. |
| Summary bullet 3, L407 | At times −1,0,1 the line 2+.5t leaves residuals −.5,1,−.5 shown in red. Their sum and their time-weighted sum vanish, giving normal equations and SSE 1.5. Equal times collapse the two model columns onto one direction, making the prediction unique but coefficients nonunique. |
| Summary bullet 4, L408 | At times −1,0,1 the line 2+.5t leaves residuals −.5,1,−.5 shown in red. Their sum and their time-weighted sum vanish, giving normal equations and SSE 1.5. Equal times collapse the two model columns onto one direction, making the prediction unique but coefficients nonunique. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L11. If p lies in a linear subspace and residual x−p is perpendicular to it, then for any q in it, ‖x−q‖²=‖x−p‖²+‖p−q‖².
- Opening L13. The best prediction vector is the unique orthogonal projection; coefficients can vary by a design matrix null vector. Repeated measurement times leave the fitted slope underdetermined.
- Opening L15. For square Q with unit, mutually orthogonal columns, QᵀQ=I gives both inverse and norm preservation.
- Recap L7. By column expansion Ax=Σxⱼaⱼ. Thus b outside the column space has no exact coefficient vector.
