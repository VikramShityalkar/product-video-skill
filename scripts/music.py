# quiet original background bed: soft pads and a light pluck, 84 bpm
import sys, wave
import numpy as np
SR=48000; bar=60/84*4; N=int(bar*8*SR); L=np.zeros(N); R=np.zeros(N); rng=np.random.default_rng(3)
f=lambda m:440*2**((m-69)/12)
ch=[[50,57,62,66,69],[47,54,62,66,69],[43,55,59,62,69],[45,57,61,64,69]]*2
def add(buf,s,x): 
    i=(np.arange(len(x))+int(s*SR))%N; np.add.at(buf,i,x)      # wraps, so the bed loops without a seam
for b,c in enumerate(ch):
    n=int((bar+1.6)*SR); t=np.arange(n)/SR; env=np.minimum(1,t/1.3)*np.minimum(1,(t[-1]-t)/1.6)
    for m in c:
        for d,B in((-.06,L),(.06,R)): add(B,b*bar,env*.05*(np.sin(2*np.pi*f(m+d)*t)+.25*np.sin(4*np.pi*f(m+d)*t)))
    for k in range(8):
        m=c[1+[0,2,3,1,2,3,1,2][k]]+12; t=np.arange(int(1.4*SR))/SR; x=np.exp(-t*4.5)*np.minimum(1,t/.006)*.075*(np.sin(2*np.pi*f(m)*t)+.3*np.sin(4*np.pi*f(m)*t)*np.exp(-t*6)); p=.35+.3*(k%2)
        for dl,g in((0,1),(60/84*.75,.35)): add(L,b*bar+k*bar/8+dl,x*g*(1-p)*1.6); add(R,b*bar+k*bar/8+dl,x*g*p*1.6)
x=np.stack([L,R],1); x=x/np.abs(x).max()*.7; w=wave.open(sys.argv[1],'wb'); w.setparams((2,2,SR,0,'NONE','')); w.writeframes((x*32767).astype('<i2').tobytes()); w.close(); print('music',N/SR)
