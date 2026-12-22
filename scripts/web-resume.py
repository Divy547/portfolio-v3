"""Makes the public copy of the resume: the same PDF without the phrases given after the two file names (for example
the name of the one company it was written for).
Run: uvx --with pikepdf,pymupdf python scripts/web-resume.py <in.pdf> <out.pdf> " phrase"... Fails if one is not found."""
import sys
import pikepdf, pymupdf

src, out, *phrases = sys.argv[1:]
pdf = pikepdf.open(src); page = pdf.pages[0]; ops = list(pikepdf.parse_content_stream(page)); found = set()
for i, (args, op) in enumerate(ops):
    if str(op) != 'Tj': continue
    text = bytes(args[0])
    for p in phrases:
        if p.encode() in text: text = text.replace(p.encode(), b''); found.add(p); ops[i] = ([pikepdf.String(text)], op)
assert found == set(phrases), f'not found: {set(phrases) - found}'
page.Contents = pdf.make_stream(pikepdf.unparse_content_stream(ops)); pdf.remove_unreferenced_resources(); pdf.save(out)
left = pymupdf.open(out)[0].get_text()
assert not any(p in left for p in phrases), 'check the result'
print('ok')
