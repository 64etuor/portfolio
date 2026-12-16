# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "scikit-learn==1.10.0", "xgboost==3.4.1"]
# ///
"""uv run scripts/skill-samples.py — 합성 데이터로만 모델을 학습하고 시연용 결과를 저장한다."""
import json
from pathlib import Path

import numpy as np
from scipy.stats import ttest_ind
from sklearn.datasets import make_moons
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from xgboost import XGBClassifier

seed = 41
x, y = make_moons(n_samples=600, noise=.215, random_state=seed)
train, test, labels, truth = train_test_split(x, y, test_size=120, stratify=y, random_state=seed)
models = [
    DecisionTreeClassifier(max_depth=3, random_state=seed),
    RandomForestClassifier(n_estimators=80, max_depth=7, random_state=seed),
    XGBClassifier(n_estimators=45, max_depth=3, learning_rate=.14, random_state=seed),
]
size = 33
lo, hi = np.array([-1.65, -1.1]), np.array([2.65, 1.6])
gx, gy = np.meshgrid(*np.linspace(lo, hi, size).T)
grid = np.column_stack([gx.ravel(), gy.ravel()])
results = []
for model in models:
    model.fit(train, labels)
    predictions = model.predict(test)
    probabilities = model.predict_proba(grid)[:, 1]
    results.append(dict(
        field=''.join('0123456789abcdef'[round(float(v)*15)] for v in probabilities),
        predicted=''.join(str(int(v)) for v in predictions),
        importance=round(float(model.feature_importances_[0]), 3),
    ))
points = np.column_stack([((test-lo)/(hi-lo)).round(4), truth]).tolist()
rng = np.random.default_rng(seed)
a, b = rng.normal(10, .17, 64), rng.normal(10.11, .17, 64)
bins = np.linspace(9.4, 10.7, 27)
samples = dict(size=size, points=points, results=results, histograms=[np.histogram(v,bins)[0].tolist() for v in (a,b)],
               means=[round(float(v.mean()),3) for v in (a,b)], p=round(float(ttest_ind(a,b,equal_var=False).pvalue),5))
target = Path(__file__).resolve().parents[1] / 'src/scenes/skill-lab/samples.json'
target.write_text(json.dumps(samples, separators=(',',':'))+'\n')
