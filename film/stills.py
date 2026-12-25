"""Cleans raw 1080x2408 phone captures: replaces the phone's own status and gesture bars with a neutral one.
usage: python stills.py <raw folder> <out folder> name=raw [name=raw ...]"""
import sys; from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H, TOP, CUT, END = 1080, 2420, 150, 90, 2360
def clean(path, time='9:41'):
    im = Image.open(path).convert('RGB'); out = Image.new('RGB', (W, H))
    strip = im.crop((0, CUT, W, CUT + 5)).filter(ImageFilter.GaussianBlur(6)).resize((W, TOP)); out.paste(strip, (0, 0)); out.paste(im.crop((0, CUT, W, END)), (0, TOP))
    lum = sum(im.getpixel((540, CUT + 3))) / 3; c = (7, 9, 14) if lum > 150 else (255, 255, 255)
    k = 3; o = Image.new('RGBA', (W * k, TOP * k)); d = ImageDraw.Draw(o); f = ImageFont.truetype(FONT, 50 * k); a = c + (255,)
    d.text((150 * k, 74 * k), time, font=f, fill=a, anchor='mm')
    for i in range(4): h = 14 + i * 7; d.rounded_rectangle([(812 + i * 14) * k, (91 - h) * k, (821 + i * 14) * k, 91 * k], 3 * k, fill=a)
    for r in (13, 25, 37): d.arc([(904 - r) * k, (88 - r) * k, (904 + r) * k, (88 + r) * k], 225, 315, fill=a, width=7 * k)
    d.rounded_rectangle([950 * k, 57 * k, 1015 * k, 91 * k], 11 * k, outline=c + (120,), width=3 * k); d.rounded_rectangle([956 * k, 63 * k, 1009 * k, 85 * k], 6 * k, fill=a); d.rounded_rectangle([1018 * k, 68 * k, 1022 * k, 80 * k], 2 * k, fill=c + (120,))
    out.paste(o.resize((W, TOP), Image.LANCZOS), (0, 0), o.resize((W, TOP), Image.LANCZOS)); return out
FONT = 'Geist-SemiBold.ttf'
if __name__ == '__main__':
    import os; raw, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
    for p in sys.argv[3:]: n, r = p.split('='); clean(f'{raw}/{r}.png').resize((540, 1210), Image.LANCZOS).save(f'{dst}/{n}.webp', quality=88, method=6)
