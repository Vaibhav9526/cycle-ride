import sys;from PIL import Image
fs=sys.argv[2:];n=len(fs);c=min(4,n);w=480;H=[];ims=[]
for f in fs:
    i=Image.open(f).convert('RGBA');i.thumbnail((w,w));b=Image.new('RGBA',(w,w),(150,150,155,255));b.alpha_composite(i,((w-i.width)//2,(w-i.height)//2));ims.append(b.convert('RGB'))
o=Image.new('RGB',(c*w,-(-n//c)*w))
for k,i in enumerate(ims):o.paste(i,(k%c*w,k//c*w))
o.save(sys.argv[1],quality=88)
