"use strict";

const DiceAnimation = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const cube = [
    [-1,-1,-1], [-1,-1,1], [-1,1,-1], [-1,1,1],
    [1,-1,-1], [1,-1,1], [1,1,-1], [1,1,1],
  ];
  const ico = [];
  for (const a of [-1, 1]) {
    for (const b of [-phi, phi]) ico.push([0,a,b], [a,b,0], [b,0,a]);
  }

  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const cross = ([x,y,z], [a,b,c]) => [y*c - z*b, z*a - x*c, x*b - y*a];
  const unit = vector => {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
  };

  function shape(vertices, faces) {
    return faces.map(indices => {
      const corners = indices.map(index => vertices[index]);
      const origin = corners[0];
      const firstEdge = subtract(corners[1], origin);
      const normal = unit(cross(firstEdge, subtract(corners[2], origin)));
      const outward = dot(normal, origin) < 0 ? normal.map(value => -value) : normal;
      const tangent = unit(firstEdge);
      return { corners, axes: [tangent, cross(outward, tangent), outward] };
    });
  }

  const triangles = [];
  const edge = (a, b) => Math.abs(Math.hypot(...subtract(ico[a], ico[b])) - 2) < .001;
  for (let a = 0; a < ico.length; a++) {
    for (let b = a + 1; b < ico.length; b++) {
      if (!edge(a, b)) continue;
      for (let c = b + 1; c < ico.length; c++) {
        if (edge(a, c) && edge(b, c)) triangles.push([a,b,c]);
      }
    }
  }

  const shapes = {
    w6: shape(cube, [[1,3,7,5], [0,1,5,4], [4,5,7,6], [0,2,3,1], [2,6,7,3], [0,4,6,2]]),
    w20: shape(ico, triangles),
  };

  function rotation([x,y,z], a, b) {
    const vertical = y * Math.cos(a) - z * Math.sin(a);
    const depth = y * Math.sin(a) + z * Math.cos(a);
    return [x * Math.cos(b) + depth * Math.sin(b), vertical, depth * Math.cos(b) - x * Math.sin(b)];
  }

  function paintDie(ctx, die, x, y, remaining, scale) {
    const turnX = remaining * Math.PI * 2.4;
    const turnY = remaining * Math.PI * 1.65;
    const transform = point => rotation(die.axes.map(axis => dot(point, axis)), turnX, turnY);
    die.faces.forEach(({ corners, axes }, index) => {
      const light = transform(axes[2])[2];
      if (light <= 0) return;
      const points = corners.map(transform).map(([px,py,pz]) => {
        const perspective = scale * 7 / (7 - pz);
        return [x + px * perspective, y - py * perspective];
      });
      ctx.beginPath();
      points.forEach(([px,py], corner) => corner ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
      ctx.closePath();
      ctx.fillStyle = `hsl(${die.hue} 44% ${37 + light * 43}%)`;
      ctx.fill();
      ctx.strokeStyle = "#392e25";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (light < .42) return;
      const center = points.reduce(([sumX,sumY], [px,py]) => [sumX + px, sumY + py], [0,0]);
      ctx.fillStyle = "#221f20";
      ctx.fillText(index + 1, center[0] / points.length, center[1] / points.length);
    });
  }

  function play(canvas, values, duration, isCurrent, enemy = false) {
    const throws = Object.entries(values).map(([key, result]) => ({ key, result, enemy }));
    return animate(canvas, throws, duration, isCurrent);
  }

  function playInitiative(canvas, heroRoll, enemyRoll, duration, isCurrent) {
    const throws = [{ key: "w20", result: enemyRoll, enemy: true }];
    if (heroRoll !== null) throws.unshift({ key: "w20", result: heroRoll, enemy: false });
    return animate(canvas, throws, duration, isCurrent, true);
  }

  function animate(canvas, throws, duration, isCurrent, opposed = false) {
    const dice = throws.map(({ key, result, enemy }) => ({
      faces: shapes[key], axes: shapes[key][result - 1].axes,
      hue: key === "w6" ? 43 : opposed && enemy ? 15 : 164,
      scale: key === "w6" ? 25 : 30, enemy,
    }));
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    canvas.hidden = false;
    return new Promise(done => {
      let start;
      function draw(timestamp) {
        if (!isCurrent()) {
          canvas.hidden = true;
          done();
          return;
        }
        start ??= timestamp;
        const progress = Math.min(1, (timestamp - start) / duration);
        const flight = Math.min(1, progress / .72);
        const travel = flight * flight * (3 - 2 * flight);
        ctx.clearRect(0, 0, width, height);
        ctx.font = "bold 17px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        dice.forEach((die, index) => {
          const landing = opposed ? width / 2 + (die.enemy ? 57 : -57)
            : width / 2 + (index - (dice.length - 1) / 2) * 114;
          const launch = die.enemy ? width + 40 : opposed ? -40 : width * .83 + index * 75;
          const y = height * (.53 + (1 - travel) * (die.enemy ? -.38 : .42)) -
            Math.abs(Math.sin(travel * Math.PI * 2)) * (1 - travel) * 35;
          paintDie(ctx, die, launch + (landing - launch) * travel, y, 1 - travel, die.scale);
        });
        if (progress === 1) {
          canvas.hidden = true;
          done();
        } else requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    });
  }

  return { play, playInitiative };
})();
