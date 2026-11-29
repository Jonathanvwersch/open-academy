from data import data


EPOCHS = 100
SETTINGS = ((0.0, 0.0), (0.1, 0.25))


def experiment(candidate, seed=7):
    (train, yt), (validation, yv), (test, ys) = data()
    train, validation, test = candidate.normalize(train, validation, test)
    records = []
    states = []
    for decay, dropout in SETTINGS:
        model = candidate.build_model(seed)
        model.dropout = dropout
        optimizer = candidate.Adam(model.params, lr=0.01, weight_decay=decay)
        for epoch in range(EPOCHS):
            candidate.train_epoch(model, train, yt, optimizer, 32, seed + epoch)
            train_loss, _ = candidate.evaluate(model, train, yt)
            validation_loss, accuracy = candidate.evaluate(model, validation, yv)
            records.append(dict(weight_decay=decay, dropout=dropout, epoch=epoch + 1,
                                train_loss=train_loss, validation_loss=validation_loss,
                                validation_accuracy=accuracy))
            states.append({name: param.copy() for name, param in model.params.items()})
    selected = candidate.choose_checkpoint(records)
    model.params = states[selected]
    test_loss, test_accuracy = candidate.evaluate(model, test, ys)
    return records, selected, test_loss, test_accuracy
