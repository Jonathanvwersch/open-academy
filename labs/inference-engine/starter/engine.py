def decode_one(model, token, cache):
    """Return next-token logits [vocab] and updated (keys, values) arrays."""
    raise NotImplementedError


def quantize(weight):
    """Return a symmetric int8 matrix and one floating scale per output column."""
    raise NotImplementedError


def compile_chain(ops):
    """Compile a lazy list of ('mul'|'add', scalar) operations to a one-pass callable."""
    raise NotImplementedError
