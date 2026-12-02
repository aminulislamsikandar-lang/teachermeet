class P extends AudioWorkletProcessor{
  constructor(){super();this.r=sampleRate/16000;this.acc=0;this.sum=0;this.cnt=0;this.out=[];this.e=0;}
  process(inputs){
    const c=inputs[0][0]; if(!c) return true;
    for(let i=0;i<c.length;i++){
      const s=c[i]; this.sum+=s; this.cnt++; this.acc+=1; this.e+=s*s;
      if(this.acc>=this.r){this.acc-=this.r;this.out.push(this.sum/this.cnt);this.sum=0;this.cnt=0;}
    }
    if(this.out.length>=1600){
      const n=this.out.length, i16=new Int16Array(n);
      for(let i=0;i<n;i++){const v=Math.max(-1,Math.min(1,this.out[i]));i16[i]=v<0?v*32768:v*32767;}
      const rms=Math.sqrt(this.e/Math.max(1,n*this.r)); this.e=0; this.out=[];
      this.port.postMessage({pcm:i16.buffer,rms},[i16.buffer]);
    }
    return true;
  }
}
registerProcessor('p',P);
