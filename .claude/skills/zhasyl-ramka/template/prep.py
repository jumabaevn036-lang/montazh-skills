"""Frames -> brightened people. Usage: prep.py (extracts, masks, relights into work/r)."""
import cv2,json,numpy as np,glob,os,subprocess,sys,urllib.request
from multiprocessing import get_context
C=json.load(open('config.json'));W,H=1080,1920;ST=10
D=np.array([.114,.587,.299],np.float32);URL='https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx'
def masks(A):
    mp='models/isnet-general-use.onnx'
    try:
        if not os.path.exists(mp): urllib.request.urlretrieve(URL,mp+'.part');os.rename(mp+'.part',mp)
        try:  # openvino is ~6x faster on a CPU
            import openvino as ov
            net=ov.Core().compile_model(mp,'CPU');s=lambda x:np.array(net(x)[0])
        except ImportError:
            import onnxruntime as ort
            net=ort.InferenceSession(mp,providers=['CPUExecutionProvider']);s=lambda x:net.run(None,{net.get_inputs()[0].name:x})[0]
    except Exception as e: print('person mask model unavailable, brightening faces only:',e);s=None
    d=cv2.FaceDetectorYN.create('models/face_detection_yunet_2023mar.onnx','',(W,H),.55)
    tr=[]
    for i in sorted(set(range(0,len(A),ST))|{len(A)-1}):
        im=cv2.imread(A[i]);M=np.zeros((H,W),np.float32);e=M.copy()
        if s:
            x=cv2.resize(im,(1024,1024)).astype(np.float32)[:,:,::-1]/255-.5
            a=s(x.transpose(2,0,1)[None])[0,0];a=(a-a.min())/(np.ptp(a)+1e-6)
            M=np.clip((cv2.GaussianBlur(cv2.resize(a,(W,H)),(0,0),5)-.1)/.8,0,1)
        _,F=d.detect(im)
        if F is not None: tr.append((i,sorted([float(f[0]+f[2]/2),float(f[1]+f[3]/2)] for f in sorted(F,key=lambda f:-f[2]*f[3])[:C.get('people',2)])))
        for f in ([] if F is None else F): cv2.ellipse(e,(int(f[0]+f[2]/2),int(f[1]+f[3]/2)),(int(f[2]*.75),int(f[3]*.72)),0,0,360,1,-1)
        e=cv2.GaussianBlur(e,(0,0),22);M=np.maximum(M,e)
        np.save(f'work/k/{i}.npy',(np.stack([M,e])[:,::2,::2]*255).astype(np.uint8))
    return tr
def track(tr,n):
    # smooth camera follow: centre between the faces, so a hand-held shot stays calm inside the frame
    k=C.get('people',2);tr=[(i,q) for i,q in tr if len(q)==k]
    if not tr: return [[540,960]]*n
    o=[]
    for c in(0,1):
        v=np.interp(np.arange(n),[i for i,_ in tr],[np.mean([p[c] for p in q]) for _,q in tr]);s=40;r=3*s;w=np.exp(-.5*(np.arange(-r,r+1)/s)**2);o.append(np.convolve(np.pad(v,r,'edge'),w/w.sum(),'valid'))
    return np.stack(o,1).round(2).tolist()
def relight(a):
    i,p,n=a;cv2.setNumThreads(1);lo=i//ST*ST;hi=min(lo+ST,n-1);w=0 if hi==lo else (i-lo)/(hi-lo)
    k=(np.load(f'work/k/{lo}.npy')*(1-w)+np.load(f'work/k/{hi}.npy')*w).astype(np.float32)/255;M,fm=[cv2.resize(q,(W,H)) for q in k];fm=fm*M
    f=cv2.imread(p).astype(np.float32)/255;l=f@D;ll=cv2.GaussianBlur(l,(0,0),2.5)
    g=1-.17-.12*cv2.GaussianBlur(M,(0,0),8)-.12*cv2.GaussianBlur(fm,(0,0),14);q=np.power(np.clip(ll,.02,1),g);h=np.clip((ll-.7)/.3,0,1);q=q*(1-h)+ll*h
    o=f*np.clip(q/np.clip(ll,.02,1),1,2.4)[...,None];r=(o@D)[...,None];o=r+(o-r)*(1-.10*fm[...,None]);o=np.where(o>.85,.85+.15*np.tanh((o-.85)/.15),o)
    b=cv2.GaussianBlur(o,(0,0),1.6);o=o+(o-b)*(.6+.4*fm[...,None]);cv2.imwrite(f'work/r/{i}.jpg',(o.clip(0,1)*255).astype(np.uint8),[1,95])
if __name__=='__main__':
    if sys.argv[1:]==['relight']: A=sorted(glob.glob('work/src/*.jpg'))
    else:
        for d in('src','k','r','o'):
            os.makedirs('work/'+d,exist_ok=True)
            for f in glob.glob(f'work/{d}/*'): os.remove(f)
        subprocess.run(['ffmpeg','-v','error','-y','-ss',str(C['start']),'-t',str(C['end']-C['start']),'-i',C['video'],'-vf',f'fps=30,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}','-q:v','2','work/src/%05d.jpg'],check=True)
        A=sorted(glob.glob('work/src/*.jpg'));tr=masks(A);json.dump(track(tr,len(A)),open('work/track.json','w'))
    with get_context('spawn').Pool(max(1,os.cpu_count()-1)) as p:  # fork hangs after openvino/opencv threads
        p.map(relight,[(i,a,len(A)) for i,a in enumerate(A)],chunksize=8)
    print(len(A),'frames')
