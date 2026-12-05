"""Resource identity can be checked without installing the optional ML runtime."""
import importlib.util
from pathlib import Path
import pytest

path=Path(__file__).resolve().parents[2]/'scripts/semantic_detector_experiment.py'
spec=importlib.util.spec_from_file_location('semantic_resource_probe',path)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def test_all_three_pinned_resources_are_checked_without_loading_onnx(monkeypatch):
    checked=[]
    def digest(path):
        relative=path.relative_to(module.MODEL_DIR).as_posix();checked.append(relative)
        return module.RESOURCE_SHA256[relative]
    monkeypatch.setattr(module,'sha',digest)
    module.verify_resource_files()
    assert set(checked)=={'onnx/model.onnx','onnx/tokenizer.json','onnx/config.json'}


@pytest.mark.parametrize('changed',['onnx/model.onnx','onnx/tokenizer.json','onnx/config.json'])
def test_changed_tokenizer_config_or_weights_fail_before_optional_runtime_import(monkeypatch,changed):
    def digest(path):
        relative=path.relative_to(module.MODEL_DIR).as_posix()
        return '0'*64 if relative==changed else module.RESOURCE_SHA256[relative]
    monkeypatch.setattr(module,'sha',digest)
    with pytest.raises(ValueError,match='resource integrity'):
        module.SemanticDetector()
