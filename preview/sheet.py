# contact sheet: python preview/sheet.py out.jpg a b c d
import sys; from PIL import Image
n=sys.argv[2:]; W,H=960,540; c=2 if len(n)>1 else 1; im=Image.new('RGB',(W*c,H*((len(n)+c-1)//c)))
for i,k in enumerate(n): im.paste(Image.open(f'renders/{k}.png').convert('RGB').resize((W,H),Image.LANCZOS),((i%c)*W,(i//c)*H))
im.save(sys.argv[1],quality=88)
