import numpy as np,wave,json
C=json.load(open('config.json'));sr=48000;T0=0;D=C['end']-C['start'];N=int(D*sr);rng=np.random.default_rng(3)
def save(n,x):
    w=wave.open(n,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(x,-1,1)*32767).astype(np.int16).tobytes())
def lp(x,f):  # fft low-pass, gentle
    X=np.fft.rfft(x,axis=0);q=np.fft.rfftfreq(len(x),1/sr);g=1/np.sqrt(1+(q/f)**6);return np.fft.irfft(X*(g[:,None] if x.ndim>1 else g),len(x),axis=0)
o=np.zeros(N)
def add(b,at,z):
    s=int((at-T0)*sr);a=max(s,0);z=z[a-s:];e=min(N,a+len(z));b[a:e]+=z[:e-a]
def vuk(at,g=1,f=1.):
    n=int(.36*sr);t=np.arange(n)/sr;x=rng.standard_normal(n);y=np.zeros(n);lo=bp=0.;K=2*np.sin(np.pi*f*(250+1500*np.exp(-((t-.13)/.07)**2))/sr)
    for i in range(n): hp=x[i]-lo-.55*bp;bp+=K[i]*hp;lo+=K[i]*bp;y[i]=bp
    y*=np.exp(-((t-.13)/np.where(t<.13,.055,.075))**2);y/=np.abs(y).max()
    th=np.sin(2*np.pi*np.cumsum(55+95*np.exp(-np.maximum(t-.14,0)/.035))/sr)*np.where(t>.14,np.exp(-np.maximum(t-.14,0)/.06),0)
    add(o,at-.15,(y*.75+th*.6)*g*.30)
def pop(at,f=420,g=.09):
    n=int(.09*sr);t=np.arange(n)/sr;add(o,at,np.sin(2*np.pi*np.cumsum(f*(1+.5*np.exp(-t/.012)))/sr)*np.exp(-t/.022)*np.minimum(1,t/.002)*g)

f=lambda k:440*2**((k-69)/12)
L={q['t'] for g in C['lists'] for q in g['items']}
for q in C['big']:
    if q['t'] in L: vuk(q['t']+.05,.35,.55);pop(q['t']+.13,360,.06)
    elif q['t']>.3: vuk(q['t']+.1,.6,.5)
save('work/sfx.wav',np.repeat(o[:,None],2,1))
bpm,CH=60,[(50,[57,62,66,69]),(47,[59,62,66,69])]
m=np.zeros((N+sr*4,2));bt=60/bpm
def put(s,z,p):
    a=int(s*sr);e=min(len(m),a+len(z))
    if a<len(m): m[a:e,0]+=z[:e-a]*np.sqrt(1-p);m[a:e,1]+=z[:e-a]*np.sqrt(p)
def pad(b0,ch,L,g):
    t=np.arange(int((L+.5)*sr))/sr;en=np.minimum(1,t/1.2)*np.minimum(1,(t[-1]-t)/.5)
    for j,k in enumerate(ch):
        for d,p in((-.7,.25),(.7,.75)): put(b0,sum(np.sin(2*np.pi*(f(k)+d*.6)*h*t+j)/h**1.8 for h in(1,2,3))*en*g,p)
def pl(s,k,g,d,p): t=np.arange(int(d*4*sr))/sr;put(s,(np.sin(2*np.pi*f(k)*t)+.3*np.sin(4*np.pi*f(k)*t)*np.exp(-t/.08))*np.exp(-t/d)*np.minimum(1,t/.004)*g,p)
bar=0
while bar*4*bt<D+1:
    b0=bar*4*bt;r,ch=CH[bar%len(CH)];pad(b0,ch,4*bt,.05)
    if 1:
        pl(b0,r,.14,1.2,.5)
        for q in(0,2,3): pl(b0+q*bt,ch[q],.05,.8,.35+.1*q)
    bar+=1
m=m[:N];t=np.arange(N)/sr;m*=(np.minimum(1,t/.4)*np.minimum(1,(D-t)/1.0))[:,None];m=lp(m,7000);m/=np.abs(m).max()/.7;save('work/mus.wav',m)
