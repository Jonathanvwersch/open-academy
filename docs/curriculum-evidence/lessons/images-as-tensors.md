# Images as tensors

[Torchvision ToTensor, input and output shapes](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.ToTensor.html) · [Normalize, channel formula](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.Normalize.html)

| Passage and checked fields | Verification |
|---|---|
| iat-pixels-grid — tldr L18, explain L22, Brightness in a grid L23, figure/accessible description L28, Image shapes list height first L85, worked L94 | The displayed 4-row 5-column grayscale array has 20 entries. Its zero-based (1,3) is 153. The 0–255 scale is the chosen 8-bit format. |
| iat-channels-layout — tldr L117, explain L122, Three numbers per pixel L123, figure/accessible description L130, Put the channels first L174, worked L187 | Moving HWC to CHW permutes axes (2,0,1) while preserving the three channels at each location. The first channel retains 10,40,70,100 in row-major order; batch layout adds its own leading index. |
| iat-normalization — tldr L214, explain L218, From whole numbers to small numbers L219, Centre each channel L225, Line the means up with the channels L241, worked L244 | Dividing (153,102,51) by 255 yields (.6,.4,.2). Subtracting the specified training-channel means and dividing by their nonzero standard deviations gives (.4,.5,0). |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.
