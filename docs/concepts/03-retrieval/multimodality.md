# Multimodality

> Models that read images, scanned PDFs and charts alongside text.

## What it is

Multimodal (vision-language) models accept images as input and can read text, tables and layout from them. Combined with classic parsing (PDF text extraction, OCR), they handle real-world documents that are scanned or visually structured.

## Why it matters

Financial documents arrive as PDFs and photos. Text extraction alone loses table structure; vision models recover it but cost more and can misread numbers. A hybrid pipeline gives the best balance.

## How it works

```mermaid
flowchart LR
    F["Document"] --> T{"Has text layer?"}
    T -- yes --> P["parse_pdf: text + tables"]
    T -- no --> O["ocr_image"]
    P & O --> V["Vision model<br/>few-shot extraction"]
    V --> C["Fields + confidence + source location"]
```

## In Lumen

- The Document agent uses the `vision` tier with `parse_pdf` / `ocr_image` tools (AG-02).
- Each field records page and bounding box so it can be cited and checked.

## Pitfalls and trade-offs

- Misread digits and units — validate ranges and totals.
- Images are expensive in tokens; downscale and crop to relevant pages.
- Hidden text in documents is an injection vector (SEC-02).

## Related

**Specs:** FR-031, AG-02, EV-04

**See also:** [Few-shot](../02-prompt-and-context/few-shot.md), [Prompt injection](../07-security-governance/prompt-injection.md)
