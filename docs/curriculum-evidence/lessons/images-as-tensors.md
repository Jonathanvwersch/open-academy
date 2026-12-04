# Images as tensors

[Torchvision ToTensor, input and output shapes](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.ToTensor.html) · [Normalize, channel formula](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.Normalize.html)

| Passage and checked fields | Verification |
|---|---|
| iat-pixels-grid — tldr L18, explain L22, Brightness in a grid L23, figure/accessible description L28, Image shapes list height first L85, worked L94 | The displayed 4-row 5-column grayscale array has 20 entries. Its zero-based (1,3) is 153. The 0–255 scale is the chosen 8-bit format. |
| iat-channels-layout — tldr L117, explain L122, Three numbers per pixel L123, figure/accessible description L130, Put the channels first L174, worked L187 | Moving HWC to CHW permutes axes (2,0,1) while preserving the three channels at each location. The first channel retains 10,40,70,100 in row-major order; batch layout adds its own leading index. |
| iat-normalization — tldr L214, explain L218, From whole numbers to small numbers L219, Centre each channel L225, Line the means up with the channels L241, worked L244 | Dividing (153,102,51) by 255 yields (.6,.4,.2). Subtracting the specified training-channel means and dividing by their nonzero standard deviations gives (.4,.5,0). |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L270 | iat-pixels-grid | An unsigned byte has 256 values. Row and column locate one element of an H×W grayscale array. |
| Bullet 2, L271 | iat-channels-layout | RGB adds a channel index of length three; adding examples prepends a batch dimension under the described layouts. |
| Bullet 3, L272 | iat-channels-layout | Reordering axes preserves the identity of (row,column,channel). Merely reshaping a flattened interleaved buffer need not do so. |
| Bullet 4, L273 | iat-normalization | Dividing by 255 maps the byte endpoints to 0 and 1. Subsequent per-channel normalization requires the matching channel means and positive scales. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/images-as-tensors.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A 2×3 grayscale array has six spatial entries. Adding three color channels makes 18 scalar entries, regardless of whether the channel axis is first or last.

- Opening L11 (“To a computer, an image is a grid of numbers,…”) → iat-channels-layout, L125 (“Our grayscale image had one brightness for each pixel. An RGB…”).
- Opening L13 (“The vision models here take photos as grids of…”) → iat-channels-layout, L199 (“After transposing, the top-left pixel still has the values…”).
- Recap L7, matrices. An m×n matrix acts on n components to produce m row dot products. Multiplying a batch by a weight matrix reuses its columns for all examples. [Prerequisite lesson](../../../content/lessons/matrices.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| iat-pixels-grid | L19 → L25, L20 → L97, L21 → L87 | L28, Four rows and five columns of grayscale pixels, indexed from zero.… (visible labels include Grayscale: 4 rows × 5…, 204, 153) |
| iat-channels-layout | L118 → L125, L119 → L176, L120 → L127, L121 → L178 | L130, The same 2 by 2 RGB image in HWC and CHW: RGB triples 10,20,30;… (visible labels include HWC (2, 2, 3), G, Each RGB triple supplies…) |
| iat-normalization | L215 → L221, L216 → L239, L217 → L251 | No embedded SVG |
