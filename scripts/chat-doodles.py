"""Draws assets/chat-doodles{,@2x,@3x}.png: a seamless, transparent tile of campus icons.
The app tints it, so only the alpha channel matters. Run from the repo root."""
import json, random, sys
from PIL import Image, ImageDraw, ImageFont
B='node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/'
G=json.load(open(B+'glyphmaps/MaterialCommunityIcons.json'))
N=['basketball','book-open-variant','coffee-outline','pizza','pencil-outline','bus','music-note-outline','school-outline','bike','bag-personal-outline','gamepad-variant-outline','map-marker-outline','soccer','dumbbell','headphones','lightbulb-outline','ice-cream','camera-outline','guitar-acoustic','star-outline','chat-outline','run','leaf','palette-outline','calculator-variant-outline']
N=[n for n in N if n in G]; print(len(N),'icons')
SIZE=320; COLS=6; CELL=SIZE/COLS
for scale in (1,2,3):
    r=random.Random(7); S=SIZE*scale; tile=Image.new('L',(S,S),0)
    names=N[:]; r.shuffle(names); k=0
    for row in range(COLS):
        for col in range(COLS):
            px=int(r.uniform(25,33)*scale)
            f=ImageFont.truetype(B+'Fonts/MaterialCommunityIcons.ttf',px)
            pad=px
            g=Image.new('L',(px+pad,px+pad),0)
            ImageDraw.Draw(g).text(((px+pad)/2,(px+pad)/2),chr(G[names[k%len(names)]]),font=f,fill=255,anchor='mm'); k+=1
            g=g.rotate(r.uniform(-32,32),resample=Image.BICUBIC)
            cx=((col+.5+(.5 if row%2 else 0))*CELL+r.uniform(-9,9))*scale; cy=((row+.5)*CELL+r.uniform(-9,9))*scale
            for dx in(-S,0,S):
                for dy in(-S,0,S):
                    x,y=int(cx-g.width/2+dx),int(cy-g.height/2+dy)
                    if x>-g.width and y>-g.height and x<S and y<S:
                        layer=Image.new('L',(S,S),0); layer.paste(g,(x,y)); tile=Image.composite(layer,tile,layer.point(lambda v:255 if v else 0))
    out=Image.new('RGBA',(S,S),(0,0,0,0)); out.putalpha(tile); out.save(f'assets/chat-doodles{"" if scale==1 else f"@{scale}x"}.png',optimize=True)
