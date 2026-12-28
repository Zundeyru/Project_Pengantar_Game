import numpy as np, subprocess, os
from scipy.signal import butter, sosfilt
SR=44100
rng=np.random.default_rng(7)
def t(d): return np.arange(int(SR*d))/SR
def env(n, a=0.005, d=None, curve=4):
    x=np.arange(n)/SR; e=np.ones(n)
    na=max(1,int(a*SR)); e[:na]=np.linspace(0,1,na)
    if d is None: d=n/SR-a
    tail=np.clip((x-a)/max(d,1e-4),0,1); e*= (1-tail)**curve if curve else 1-tail
    return e
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'bandpass',fs=SR,output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f,'lowpass',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'highpass',fs=SR,output='sos'),x)
def noise(d): return rng.standard_normal(int(SR*d))
def sine(f,d,ph=0): 
    tt=t(d); f=np.broadcast_to(f,tt.shape) if np.ndim(f) else np.full(tt.shape,f)
    return np.sin(2*np.pi*np.cumsum(f)/SR+ph)
def bell(f,d,decay=5):
    tt=t(d); s=sum(a*np.sin(2*np.pi*f*m*tt) for m,a in [(1,1),(2.01,.45),(3.0,.25),(4.2,.12)])
    return s*np.exp(-decay*tt)*env(len(tt),.003,None,0)
def place(buf,s,at):
    i=int(at*SR); buf[i:i+len(s)]+=s[:len(buf)-i]; return buf
def norm(x,peak=0.89):
    x=x-np.mean(x); m=np.max(np.abs(x)); return x/m*peak if m>0 else x
def fade(x,fi=0.002,fo=0.02):
    n1,n2=int(fi*SR),int(fo*SR); x=x.copy(); x[:n1]*=np.linspace(0,1,n1); x[-n2:]*=np.linspace(1,0,n2); return x
def stereo_saw(f,d):
    tt=t(d); return 2*((f*tt)%1)-1
out={}

# langkah (2 variasi)
for i,(lo,hi,f0) in enumerate([(150,1800,95),(180,2200,110)],1):
    d=.16; n=noise(d); s=bp(n,lo,hi)*env(len(n),.002,.09,3)*.8
    s+=sine(np.linspace(f0,55,int(SR*d)),d)*env(int(SR*d),.002,.1,3)*.9
    s+=hp(noise(d),3000)*env(int(SR*d),.001,.02,3)*.15
    out[f'langkah-{i}']=(norm(lp(s,3500),.6),.16)

# pintu: derit + klik
d=.55; tt=t(d)
fm=230+60*np.sin(2*np.pi*3*tt)+np.linspace(0,120,len(tt))
cr=np.sign(np.sin(2*np.pi*np.cumsum(fm)/SR))*.35+sine(fm,d)*.5
cr=bp(cr*(0.6+0.4*np.sin(2*np.pi*37*tt)),300,2600)*env(len(tt),.04,.45,1.5)
s=cr*.7; place(s,bp(noise(.05),800,5000)*env(int(SR*.05),.001,.04,4)*.9,0.0)
place(s,lp(noise(.08),900)*env(int(SR*.08),.001,.07,3)*1.2,0.46)
out['pintu']=(norm(s,.8),d)

# teleport: whoosh naik + kilau
d=.75; tt=t(d); n=noise(d)
w=np.zeros_like(n)
for k,(a,b) in enumerate(zip(np.linspace(300,3000,8),np.linspace(900,6000,8))):
    seg=slice(int(k*len(n)/8),int((k+1)*len(n)/8)); w[seg]=bp(n,a,b)[seg]
w=lp(w,7000)*np.sin(np.pi*np.clip(tt/d,0,1))**1.5
sh=sine(np.linspace(400,1600,len(tt)),d)*.25*np.sin(np.pi*tt/d)**2
s=w+sh; place(s,bell(1568,.5,7)*.25,.45); place(s,bell(2093,.4,8)*.2,.52)
out['teleport']=(norm(s,.8),d+.3)

# buka-tas: ritsleting lalu nada kejutan
d=1.1; s=np.zeros(int(SR*d))
times=np.cumsum(np.geomspace(.03,.008,40)); times=times[times<.55]
for x in times: place(s,bp(noise(.012),1500,7000)*env(int(SR*.012),.0005,.011,2)*.6,x)
place(s,lp(noise(.5),5000)*.05*env(int(SR*.5),.01,.5,1),0)
for k,f in enumerate([523.25,659.25,783.99,1046.5]): place(s,bell(f,.6,5)*.4,.6+k*.07)
out['buka-tas']=(norm(s,.85),d+.2)

# periksa: dua nada temuan + kilau
d=.6; s=np.zeros(int(SR*d))
place(s,bell(659.25,.5,6)*.6,0); place(s,bell(987.77,.5,5)*.6,.11)
for k in range(5): place(s,hp(noise(.03),6000)*env(int(SR*.03),.001,.03,3)*.08,.15+k*.05)
out['periksa']=(norm(s,.8),d)

# buku-catatan: kertas dibalik
d=.4; tt=t(d); n=noise(d); s=np.zeros_like(n)
for k in range(10):
    a=1200+k*350; seg=slice(int(k*len(n)/10),int((k+1)*len(n)/10)); s[seg]=bp(n,a,a*2.2)[seg]
s=s*(np.sin(np.pi*np.clip(tt/.32,0,1))**.8)*(1+.6*np.sin(2*np.pi*22*tt))
place(s,bp(noise(.04),600,3000)*env(int(SR*.04),.001,.04,3)*.7,.31)
out['buku-catatan']=(norm(s,.7),d+.05)

# waktu-hampir-habis: 10 detik tik-tok, makin cepat di 3 detik terakhir
d=10; s=np.zeros(int(SR*d))
def tick(f): 
    x=bp(noise(.04),f,f*1.6)*env(int(SR*.04),.0005,.03,4)
    return x+sine(f/2,.04)*env(int(SR*.04),.0005,.03,5)*.4
times=list(np.arange(0,7,.5))+list(np.arange(7,10,.25))
for i,x in enumerate(times): place(s,tick(2600 if i%2==0 else 1900)*(.6+.4*(x/10)),x)
for x in [9.0,9.5]: place(s,bell(880,.3,10)*.25,x)
out['waktu-hampir-habis']=(norm(s,.8),d)

# suara-masuk: cap
d=.3; s=np.zeros(int(SR*d))
place(s,sine(np.linspace(140,60,int(SR*.15)),.15)*env(int(SR*.15),.001,.13,3)*1.0,0)
place(s,lp(noise(.06),2500)*env(int(SR*.06),.0005,.05,4)*.8,0)
place(s,bp(noise(.02),2000,6000)*env(int(SR*.02),.0005,.02,3)*.3,0)
out['suara-masuk']=(norm(s,.85),d)

# hasil-voting: drone + klaster naik + hentakan
d=1.6; tt=t(d); s=np.zeros(int(SR*d))
dr=lp(stereo_saw(55,d)+stereo_saw(55.4,d),400)*np.linspace(0,1,len(tt))**2*.5
cl=sum(sine(f*np.linspace(1,1.06,len(tt)),d) for f in [220,233.08,329.63,349.23])*np.linspace(0,1,len(tt))**3*.22
s+=dr+cl
hit=sine(np.linspace(90,40,int(SR*.5)),.5)*env(int(SR*.5),.002,.45,2)*1.4
place(s,hit,1.12); place(s,lp(noise(.3),1500)*env(int(SR*.3),.001,.25,3)*.7,1.12); s[int(1.12*SR):]*=1  # keep
out['hasil-voting']=(norm(s,.9),d)

# impostor-menang: akor minor gelap + motif turun
d=3.6; tt=t(d); s=np.zeros(int(SR*d))
pad=sum(lp(stereo_saw(f,d)+stereo_saw(f*1.003,d),900) for f in [73.42,110,174.61])  # D minor-ish (D,A,F)
pad*=env(len(tt),.6,d-.6,1.2)*.25
s+=pad
for k,f in enumerate([587.33,523.25,466.16,440.0,349.23]):  # D C Bb A F
    place(s,bell(f,1.2,3.5)*.35,.4+k*.38)
place(s,sine(np.linspace(60,35,int(SR*1.5)),1.5)*env(int(SR*1.5),.01,1.4,2)*.6,.0)
out['impostor-menang']=(norm(s,.85),d)

# pemain-masuk / keluar
def two(f1,f2):
    s=np.zeros(int(SR*.35)); place(s,bell(f1,.25,9)*.6,0); place(s,bell(f2,.3,8)*.6,.09); return s
out['pemain-masuk']=(norm(two(523.25,783.99),.7),.35)
out['pemain-keluar']=(norm(two(783.99,523.25),.7),.35)

os.makedirs('wav',exist_ok=True); os.makedirs('ogg',exist_ok=True); os.makedirs('mp3',exist_ok=True)
import wave
for k,(x,d) in out.items():
    x=fade(x[:int(SR*d)] if len(x)>=int(SR*d) else np.pad(x,(0,int(SR*d)-len(x))))
    pcm=(np.clip(x,-1,1)*32767).astype(np.int16)
    with wave.open(f'wav/{k}.wav','w') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'wav/{k}.wav','-c:a','libopus','-b:a','64k',f'ogg/{k}.ogg'],check=True)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'wav/{k}.wav','-c:a','libmp3lame','-b:a','128k',f'mp3/{k}.mp3'],check=True)
print(list(out))
