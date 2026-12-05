# Submission pack and unresolved requirements

Prepared locally for PS-CYB-02. Nothing has been submitted or published.

- `submission/AEGIS_Desi_Ghee_Refined.pptx`: current eight-slide deck with Desi Ghee, Saishreek Singh, Apoorv Jha and Noel David, current app screenshot, editable dataset chart/table and measured limitations. Opened/rendered in installed PowerPoint. The earlier `AEGIS_Official_Template_Draft.pptx` remains preserved as its historical checkpoint.
- `docs/PITCH_CONTENT.md`: the actual deck content and evidence source.
- `evidence/benchmark/`: immutable results, case/proposal CSVs, source/fixture manifests, honest figures and negative text-only examples.
- `evidence/browser/`: actual app screenshots, automated flow results and Axe output.
- `evidence/verification.json`, `evidence/clean-start.json`, `evidence/performance/`: software, clean setup and local performance evidence.
- `docs/DEMO_SCRIPT.md`: 90-second script and fallback disclosure.

## Verified public instructions

The organizer submission page asks for its official template and accepts PPT/PPTX/PDF up to 20 MB. Its template is eight slides. The Devfolio listing asks for ten slides. Public team-size descriptions differ (3–5 vs 4–5). Detailed source/access/browser evidence is saved in `evidence/organizer/` and summarized in RESEARCH.md.

## Before external submission

Resolve the slide-count/team-size conflicts, deadline/timezone, PS selection status, eligibility and reuse of pre-event code with organizer. Team name and member names are supplied; add contact details only if the submission requires them. Review materials and choose repository visibility/destination. Add a GitHub URL only after authorized publication. The user handles submission unless explicitly delegating it. A successful upload requires an observed receipt.

The deck is an evidence-supported draft, not a claim of accepted participation or confirmed contest compliance. Preserve the unchanged official source PPTX separately from filled deliverables. No private prior-project material is included.

## Rebuild the local deck

`scripts/build_pitch.mjs` uses the Codex bundled Artifact Tool/runtime described in TOOLS_USED.md. It reads the latest actual benchmark and saved screenshot, fills the source template, embeds native chart data and validates a new output. Use a new filename because the finalizer preserves existing deliverables:

```powershell
& 'C:\Users\nrgen\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\build_pitch.mjs AEGIS_Official_Template_Draft_v2.pptx
```

The original build used Artifact Tool. The current renderer's Skia mismatch required the documented native PowerPoint fallback; all eight refined slides were opened/rendered there and their chart/workbook values were checked. Team names come from `assets/team.json`; no contact details were invented. See `docs/FUNCTIONALITY_CLOSEOUT.md` for the current reproduction method and limitations.
