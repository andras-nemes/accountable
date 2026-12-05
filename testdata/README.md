# Shared test data

The backend decides the rules. The frontend keeps a copy so forms can check before saving.
These files are read by both test suites, so the two copies can't drift apart:

- `stage_probabilities.json`: each stage's usual probability. Checked by `backend/tests/test_stages.py` and `frontend/src/lib/stages.test.ts`.
- `validation_cases.json`: records and the field messages they should get. Checked by `backend/tests/test_schemas.py` and `frontend/src/lib/validation.test.ts`.

A value written as `{"$repeat": ["a", 201]}` means the text `a` repeated 201 times.
