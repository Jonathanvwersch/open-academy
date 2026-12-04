# rank-span

This topic enters the five AI courses through a hard prerequisite. [Lesson YAML](../../../content/lessons/rank-span.yaml) · [Goodfellow, Bengio and Courville, §2.4](https://www.deeplearningbook.org/contents/linear_algebra.html)

| Field occurrence in lesson YAML | Independent check |
|---|---|
| Objective L3, recap L7, opening L8 | Nonzero determinant makes a square map bijective. For real rectangular systems reachability and nullity decide the number of solutions. Factor storage saves only when k(m+n)<mn. |
| rsp-span, TLDR L19, L20, L21, explanation L23, L70, L83, worked L88, figures and accessible descriptions L38 | The diagram's (2,1)+2(1,2)=(4,5). The worked plane consists of (a,b,a+b), so (2,3,5) belongs but (2,3,4) does not. |
| rsp-independence-rank, TLDR L122, L123, L124, explanation L126, L138, L148, worked L151 | Columns (1,1,2),(1,2,1) are nonproportional and sum to column 3. Thus two independent pivots suffice, whereas adding the third cannot increase rank. |
| rsp-solutions, TLDR L185, L186, L187, L188, explanation L190, L200, L253, worked L263, figures and accessible descriptions L205 | Every drawn column is parallel to (1,2). The point (3,6) lies on the line and has infinitely many coefficient pairs, while (3,1) is off it. For a reachable target, differences between solutions are precisely null vectors. |
| rsp-low-rank, TLDR L323, L324, L325, explanation L327, L343, L353, worked L386, figures and accessible descriptions L368 | Each column of UV is U times a coefficient vector, bounding rank by the inner dimension. 1000×10 plus 10×1000 stores 20,000 versus 1,000,000 entries. A nonzero outer product has rank exactly one. The small 3×2 case costs 12 versus 9. |
| Summary bullet 1, L429 | The diagram's (2,1)+2(1,2)=(4,5). The worked plane consists of (a,b,a+b), so (2,3,5) belongs but (2,3,4) does not. |
| Summary bullet 2, L430 | Columns (1,1,2),(1,2,1) are nonproportional and sum to column 3. Thus two independent pivots suffice, whereas adding the third cannot increase rank. |
| Summary bullet 3, L431 | Every drawn column is parallel to (1,2). The point (3,6) lies on the line and has infinitely many coefficient pairs, while (3,1) is off it. For a reachable target, differences between solutions are precisely null vectors. |
| Summary bullet 4, L432 | Each column of UV is U times a coefficient vector, bounding rank by the inner dimension. 1000×10 plus 10×1000 stores 20,000 versus 1,000,000 entries. A nonzero outer product has rank exactly one. The small 3×2 case costs 12 versus 9. |

Every SVG was rendered. The figure rows above identify the depicted quantities, plotted coordinates or transformations checked against the accessible descriptions.

## Opening and recap checks

- Opening L11. The set of all coefficient combinations is closed under addition and scalar multiplication. The maximum number of independent columns is the dimension of their span.
- Opening L13. Over the reals, when b is reachable the solution family is x₀+ker(A). Kernel dimension n−rank(A) decides uniqueness. A factorization with k(m+n) entries beats mn entries only when that inequality is strict.
- Recap L7. Left multiplication by A⁻¹ maps any proposed Ax=b solution to x=A⁻¹b. Multiplication back by A checks it.
