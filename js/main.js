function draw() {
  if (state === 'lobby') drawLobby();
  else if (state === 'upgrade') drawUpgrade();
  else drawPlay();
}

function loop() {
  const steps = (state === 'play' && !result) ? gameSpeed : 1;
  for (let k = 0; k < steps; k++) update();
  draw();
  requestAnimationFrame(loop);
}
loop();
