import os
from pathlib import Path
import pypdfium2 as pdfium
from pypdf import PdfReader
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
out = root / 'tmp' / 'odyssey-review'
out.mkdir(parents=True, exist_ok=True)
pdf_root = Path(os.environ.get('GRIEGOS_PDF_OUT', root / 'assets/academy/pdfs'))
files = sorted(pdf_root.rglob('*.pdf'))
assert len(files) == 35, f'Esperados 35 PDF; encontrados {len(files)}'
sheet = Image.new('RGB', (1400, 7 * 330), '#dddddd')
draw = ImageDraw.Draw(sheet)
pages = 0
for index, file in enumerate(files):
    reader = PdfReader(file)
    assert all(page.extract_text().strip() for page in reader.pages), file
    pages += len(reader.pages)
    pdf = pdfium.PdfDocument(str(file))
    bitmap = pdf[0].render(scale=.42).to_pil().convert('RGB')
    bitmap.thumbnail((270, 300))
    x, y = (index % 5) * 280, (index // 5) * 330
    sheet.paste(bitmap, (x, y))
    draw.text((x+5,y+303),file.stem[:32],fill='black')
    if file.stem in ['hipertrofia-inicio','evaluacion-entrenador','alimentacion-hipertrofia']:
        for n in range(min(2,len(pdf))):
            pdf[n].render(scale=1.2).to_pil().save(out / f'{file.stem}-{n+1}.png')
sheet.save(out / 'pdf-covers.jpg')
print(f'{len(files)} PDF, {pages} páginas; extracción y render correctos.')
