# ContextGuard AI V2 — Data Models

> These schemas define the planned V2 client-side data structures while preserving exact V1 API compatibility (`POST /api/context-war`).

## 1. Uploaded Document (`UploadedDocument`)
```json
{
  "docId": "D1",
  "originalName": "transcript.pdf",
  "mimeType": "application/pdf",
  "detectedType": "pdf",
  "sizeBytes": 124512,
  "sha256": "hex-string",
  "status": "queued | extracting | ocr | ready | error",
  "uploadedAt": "ISO-8601"
}
```
> A matching SHA-256 hash verifies byte identity/deduplication only — it does **not** prove issuer authenticity.

## 2. Extracted Content (`ExtractedContent`)
```json
{
  "docId": "D1",
  "text": "Full extracted text (never silently truncated)",
  "editedText": null,
  "pageCount": 2,
  "pages": [{ "page": 1, "text": "...", "source": "text | ocr", "confidence": 0.96 }],
  "extractionMethod": "native | pdfjs | mammoth | sheetjs | papaparse | tesseract",
  "warnings": []
}
```

## 3. Page-Level Source Reference (`SourceReference`)
```json
{
  "docId": "D1",
  "page": 1,
  "startOffset": 0,
  "endOffset": 84,
  "excerpt": "Official transcript, Asha: CGPA 7.2."
}
```

## 4. File Metadata (`FileMetadata`)
```json
{
  "originalName": "transcript.pdf",
  "extension": "pdf",
  "mimeType": "application/pdf",
  "sizeBytes": 124512,
  "lastModified": "ISO-8601",
  "sha256": "hex-string"
}
```

## 5. Document Classification (`DocumentClassification`)
```json
{
  "docId": "D1",
  "category": "final_policy | draft_policy | official_record | official_correction | unofficial_message | unknown",
  "authorityRank": 100,
  "entities": ["Asha", "Nexa"]
}
```

## 6. Verification Result (`VerificationResult`)
```json
{
  "docId": "D1",
  "signatureValid": true,
  "duplicateOf": null,
  "issues": [],
  "authenticityClaim": false
}
```

## 7. Case Record (`CaseRecord` — Opt-in IndexedDB Only)
```json
{
  "case_id": "CW-001",
  "question": "Does Asha qualify for the Nexa drive?",
  "documents": [],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

## 8. Analysis Result (`AnalysisResult` — V1 Contract Preserved)
```json
{
  "case_id": "CW-001",
  "decision": "eligible | ineligible | insufficient_info",
  "evidence": ["D1", "D3", "D5"]
}
```

## 9. Evidence Reference (`EvidenceReference`)
```json
{
  "docId": "D1",
  "sources": [{ "page": 1, "excerpt": "..." }],
  "role": "policy | requirement_proof | disqualifier | conflict | pending_notice"
}
```

## 10. Processing Status (`ProcessingStatus`)
```json
{
  "docId": "D1",
  "stage": "upload | validate | hash | extract | ocr | ready | error | cancelled",
  "progress": 0,
  "error": null
}
```

## 11. Report Metadata (`ReportMetadata`)
```json
{
  "case_id": "CW-001",
  "generatedAt": "ISO-8601",
  "format": "pdf | json | csv | print",
  "engineVersion": "2.1.0-dev",
  "aiUsed": false
}
```
