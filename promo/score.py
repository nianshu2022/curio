import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=48000
buf=np.zeros((45*R,2))
rng=np.random.default_rng(42)
pi=np.pi
def timeline(d): return np.arange(round(d*R))/R
def env(t,atk,dec):return (1-np.exp(-t/atk))*np.exp(-t/dec)*np.minimum(1,(t[-1]-t)/.04)
def mix(a,x,vol,pan=0):
 i=round(a*R)
 if i>=len(buf):return
 n=min(len(x),len(buf)-i)
 buf[i:i+n]+=x[:n,None]*vol*np.sqrt([1-pan,1+pan])
def noise(t,f,band='lowpass'):return signal.sosfilt(signal.butter(2,f,band,fs=R,output='sos'),rng.normal(size=t.size))
def note(a,midi,vol,kind='bell',pan=0,d=1.5):
 t=timeline(d)
 w=2*pi*440*2**((midi-69)/12)*t
 if kind=='keys':
  x=(np.sin(w+.61*np.exp(-t*6)*np.sin(2*w))+.23*np.sin(w*2.002)+.085*np.sin(w*3))*env(t,.014,.75)
 elif kind=='pad':
  x=(np.sin(w*1.003)+np.sin(w*.997)+.19*np.sin(w*2))*env(t,.32,1.14)*np.minimum(1,(t[-1]-t)/.5)
 elif kind=='bass':
  x=(np.sin(w)+.26*np.sin(2*w)+.085*np.sin(3*w))*env(t,.008,.42)
 else:
  x=(np.sin(w+.24*np.sin(5.01*w)*np.exp(-t*15))+.22*np.sin(2.01*w)*np.exp(-t*3)+.09*np.sin(3*w))*env(t,.004,.32)
  mix(a+.375,x,.20*vol,-pan)
  mix(a+.75,x,.085*vol,pan)
 mix(a,x,vol,pan)
def pop(a,midi,pan):
 t=timeline(.17)
 f=440*2**((midi-69)/12)
 x=np.sin(2*pi*f*(t-.014*(1-np.exp(-t*40))))*env(t,.002,.033)
 mix(a,x,.092,pan)
def beat(a,mode,vol):
 t=timeline(.36)
 if mode=='k':
  x=np.sin(2*pi*(53*t+2.35*(1-np.exp(-t*44))))*env(t,.001,.083)
 elif mode=='s':
  x=(noise(t,[850,7000],'bandpass')+.35*np.sin(2*pi*180*t))*env(t,.001,.058)
 else:x=noise(t,8100,'highpass')*env(t,.001,.024)
 mix(a,x,vol,0 if mode=='k' else rng.uniform(-.32,.32))
chords=[(38,[57,61,64,66]),(40,[56,59,62,66]),(37,[56,59,61,64]),(42,[57,61,64,68])]
mel=[[76,73,69,71,73],[71,68,71,76,78],[76,73,71,68,69],[73,69,68,64,66]]
for i in range(22):
 a=i*2
 j=(i-2)%4
 root,notes=chords[j]
 if i==21:root,notes=33,[52,57,61,64,71]
 for k,m in enumerate(notes):
  note(a+.026*k,m,.052 if i>=2 else .033,'keys',-.45+k*.26,2)
  if i>1:note(a,m,.023,'pad',.48-k*.26,2.7)
 if i in (0,1,2,17,19,21):continue
 for h in [0,.75,1.5]:
  note(a+h,root+(12 if h==.75 else 0),.145 if h==0 else .094,'bass',0,.66 if h==0 else .42)
 for h in [0,1,1.75]:
  if h!=1.75 or i%2==1:beat(a+h,'k',.29 if h==0 else .23)
 for h in [.5,1.5]:beat(a+h,'s',.117)
 for h in range(8):
  if h%2 or i in range(12,17):beat(a+h*.25+.016*(h%2),'h',.029 if h%2 else .013)
 if i in [3,4,5,6,9,12,13,14,15,16,18,20]:
  for k,h in enumerate([0,.375,.75,1.25,1.5]):
   if i%2 and k in [1,4]:continue
   note(a+h,mel[j][k],.081 if k==0 else .055,pan=.25*np.sin(k))
 if i in [7,8,10,11]:
  for k,h in enumerate([.25,.75,1.25,1.75]):
   note(a+h,notes[k]+12,.043,'keys',(-1)**k*.4,.47)
for i in range(12):pop(.06+.115*i,65+[4,7,9,11,7,9,12,16,11,9,12,16][i],.55*(-1)**i)
for a in [4.85,8.85,14.74,20.87,27.92,31.12,33.94,38.67]:
 t=timeline(.95)
 x=noise(t,1650)*np.sin(pi*t/.95)**3
 mix(a-.56,x,.18,-.34);mix(a-.54,x,.15,.4)
for a,m in [(5,69),(5.16,76),(5.42,81),(5.78,85),(17.36,76),(17.5,81),(17.73,85),(34.64,73),(34.89,76),(35.69,81),(37.23,80),(38.9,69),(39.11,73),(39.38,76),(39.75,81),(42,69),(42.14,76),(42.32,81)]:
 note(a,m,.093,pan=.25*np.sin(a*5),d=2)
for a in [9.18,24.01]:
 for i in range(4 if a<10 else 3):pop(a+i*.16,[69,73,76,81][i],-.44+.29*i)
for a in [15.62,15.73,15.84,16.38]+[21.8+1.9*i/7 for i in range(1,8)]+[23.88]:
 t=timeline(.079)
 mix(a,(noise(t,4100)+.29*np.sin(t*4100))*env(t,.0006,.012),.136,rng.uniform(-.35,.35))
for i in range(2):
 impulse=rng.normal(size=R)*np.exp(-timeline(1)*6)
 impulse[:1000]=0
 buf[:,i]+=signal.fftconvolve(buf[:,i],impulse,'full')[:len(buf)]*.0023
buf*=np.clip((45-np.arange(len(buf))/R)/1.8,0,1)[:,None]
write('score.wav',R,(np.tanh(buf*1.75)*29700).astype(np.int16))
