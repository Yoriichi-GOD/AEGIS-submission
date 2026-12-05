"""Fixed one-shot offline worker; one bounded JSON input and one redacted JSON output."""
import json
import os
import sys

os.environ["HF_HUB_OFFLINE"]="1"
os.environ["TRANSFORMERS_OFFLINE"]="1"
os.environ["TOKENIZERS_PARALLELISM"]="false"

from semantic_detector_experiment import SemanticDetector,MODEL_ID,REVISION


def main():
    try:
        line=sys.stdin.readline(100001)
        if len(line)>100000:raise ValueError("Bounded line exceeded")
        value=json.loads(line)
        if not isinstance(value,dict) or set(value)!={"text"}:raise ValueError("Expected one text field")
    except Exception:
        print(json.dumps({"status":"ERROR","error_code":"SEMANTIC_INPUT_INVALID","model_id":MODEL_ID,"model_revision":REVISION,"score":None,"flagged":None,"advisory_only":True}));return
    try:
        detector=SemanticDetector()
        result=detector.inspect(value["text"])
    except Exception:
        result={"status":"ERROR","error_code":"SEMANTIC_MODEL_OR_INPUT_UNAVAILABLE","model_id":MODEL_ID,"model_revision":REVISION,"score":None,"flagged":None,"advisory_only":True}
    print(json.dumps(result,allow_nan=False),flush=True)


if __name__=="__main__":main()
