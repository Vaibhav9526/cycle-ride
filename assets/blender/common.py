from lib import *
paint = lambda c='#c9ccd0', r=.24: mat('paint', c, max(r, .34), .08, paint=True, coat=1)
blk = mat('trim', '#17181a', .55); rubb = mat('rubber', '#141414', .9); chrome = mat('chrome', '#d8dadc', .08, 1); steel = mat('steel', '#8b8d8f', .35, 1); amber = mat('amber', '#d86a10', .15, emit=.4); red = mat('taillight', '#8a0a08', .10, emit=.55); clear = mat('reverse', '#b9b6b0', .08, .4); under = mat('under', '#0e0d0c', .9); dash = mat('dash', '#24262a', .7); seat = mat('seat', '#3a3c40', .9); rust = mat('exhaust', '#6b5f55', .5, .8)
def rect(x0, z0, x1, z1, r=.03, n=5): return rounded([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r, n)
def seats_row(f, z, xs, w, m=seat, back=.55): return [q for x in xs for q in chair(x, f, z, w, m, back, False, .15)]
