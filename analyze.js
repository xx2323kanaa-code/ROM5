async function analyze() {
  const out = document.getElementById("result");
  const file = document.getElementById("videoInput").files[0];
  if (!file) {
    out.innerText = "動画を選択してください";
    return;
  }

  out.innerText = "解析中…（30秒ほどお待ちください）";

  const video = document.createElement("video");
  video.src = URL.createObjectURL(file);
  await video.play();

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const fps = 2;               // ← ゆっくりでOK
  let total = 0, detected = 0;

  let MCP = [], PIP = [], DIP = [];

  const hands = new Hands({
    locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
  });
  hands.setOptions({ maxNumHands:1, modelComplexity:1 });

  hands.onResults(res => {
    total++;
    if (!res.multiHandLandmarks) return;

    detected++;
    const lm = res.multiHandLandmarks[0];

    // 小指ランドマーク
    const mcp = lm[17];
    const pip = lm[18];
    const dip = lm[19];
    const tip = lm[20];
    const palm = lm[0];

    MCP.push(angle(palm, mcp, pip));
    PIP.push(angle(mcp, pip, dip));
    DIP.push(angle(pip, dip, tip));
  });

  for (let t = 0; t < video.duration; t += 1/fps) {
    video.currentTime = t;
    await new Promise(r => setTimeout(r, 120));
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video,0,0);
    await hands.send({image:canvas});
  }

  // ===== 品質チェック =====
  const vis = detected / total;
  if (vis < 0.7) {
    out.innerHTML = "⚠️ 小指が十分に見えていません。<br>側面から撮影してください。";
    return;
  }

  // ===== 最大屈曲角（JOA的）=====
  const res = {
    MCP: Math.max(...MCP),
    PIP: Math.max(...PIP),
    DIP: Math.max(...DIP)
  };

  out.innerHTML = `
  <b>測定完了</b><br><br>
  MCP屈曲：${res.MCP.toFixed(1)}°<br>
  PIP屈曲：${res.PIP.toFixed(1)}°<br>
  DIP屈曲：${res.DIP.toFixed(1)}°
  `;
}

// 3点角度
function angle(a,b,c){
  const ab = {x:a.x-b.x, y:a.y-b.y};
  const cb = {x:c.x-b.x, y:c.y-b.y};
  const dot = ab.x*cb.x + ab.y*cb.y;
  const mag = Math.hypot(ab.x,ab.y)*Math.hypot(cb.x,cb.y);
  return Math.acos(dot/mag)*180/Math.PI;
}
