import * as THREE from 'three';

export function buildOfficeEnvironment(scene: THREE.Scene) {
  const env = new THREE.Group();

  // 中央のウッドデッキ（開放的な作業スペース）
  const deck = new THREE.Mesh(
    new THREE.CircleGeometry(10.0, 48),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.005;
  deck.receiveShadow = true;
  env.add(deck);

  // 外側の芝生リング
  const grass = new THREE.Mesh(
    new THREE.RingGeometry(10.0, 24.0, 48),
    new THREE.MeshStandardMaterial({ color: 0x14331d, roughness: 0.95 }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = 0.002;
  grass.receiveShadow = true;
  env.add(grass);

  // 手前側の小道（踏み石で入口・開放感を演出）
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  for (let i = 0; i < 5; i += 1) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.08, 10), stoneMat);
    stone.position.set((i % 2 === 0 ? -0.45 : 0.45), 0.04, 11.2 + i * 1.5);
    stone.receiveShadow = true;
    env.add(stone);
  }

  // 360度の森の木々（手前の小道付近だけ開けておく）
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const broadLeafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });

  const treeCount = 12;
  for (let i = 0; i < treeCount; i += 1) {
    const angle = (i / treeCount) * Math.PI * 2;
    // 手前（z > 0, x ≈ 0、つまり angle ≈ Math.PI / 2）は小道として空ける
    if (Math.abs(angle - Math.PI / 2) < 0.35) continue;

    const r = 13.8 + (i % 3) * 2.2;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const scale = 0.85 + (i % 3) * 0.25;

    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.0, 10), trunkMat);
    trunk.position.y = 1.0;
    trunk.castShadow = true;
    tree.add(trunk);

    if (i % 2 === 0) {
      // 針葉樹（2段の円錐）
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.4, 10), pineMat);
      cone1.position.y = 2.6;
      cone1.castShadow = true;
      tree.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.0, 10), pineMat);
      cone2.position.y = 3.8;
      cone2.castShadow = true;
      tree.add(cone2);
    } else {
      // 広葉樹（丸みのある葉）
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 12), broadLeafMat);
      crown.position.y = 2.8;
      crown.castShadow = true;
      tree.add(crown);
    }

    tree.scale.setScalar(scale);
    tree.position.set(x, 0, z);
    env.add(tree);
  }

  // 自然の岩と切り株を点在させる
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.2;
    if (Math.abs(angle - Math.PI / 2) < 0.35) continue;
    const r = 11.4 + (i % 2) * 1.4;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    if (i % 2 === 0) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
      rock.position.set(x, 0.3, z);
      rock.scale.set(1.2, 0.7, 1.0);
      rock.castShadow = true;
      env.add(rock);
    } else {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.5, 10), trunkMat);
      stump.position.set(x, 0.25, z);
      stump.castShadow = true;
      env.add(stump);
    }
  }

  // 温かみのあるランタン（小道の両脇と奥）
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const lanternPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 });
  for (const [lx, lz] of [
    [-1.8, 10.6],
    [1.8, 10.6],
    [-9.5, -6.5],
    [9.5, -6.5],
  ] as const) {
    const lantern = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8), lanternPostMat);
    post.position.y = 0.7;
    lantern.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), lanternGlowMat);
    bulb.position.y = 1.5;
    lantern.add(bulb);
    lantern.position.set(lx, 0, lz);
    env.add(lantern);
  }

  // 季節のパーティクル（雪・桜・ホタル・紅葉）
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const isWinter = month === 12 || month <= 2;
  const isSpring = month >= 3 && month <= 5;
  const isSummer = month >= 6 && month <= 8;
  const isChristmas = month === 12 && day >= 15 && day <= 25;

  const particleCount = isSummer ? 45 : 55;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 11.0 + Math.random() * 9.0;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.random() * 14 + 0.5;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleColor = isWinter
    ? 0xf8fafc
    : isSpring
      ? 0xf9a8d4
      : isSummer
        ? 0xd9f99d
        : 0xf97316;
  const particleMat = new THREE.PointsMaterial({
    color: particleColor,
    size: isWinter ? 0.12 : isSummer ? 0.16 : 0.18,
    transparent: true,
    opacity: 0.75,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  env.add(particles);

  // クリスマスシーズン（12/15〜12/25）: 空を駆けるサンタとトナカイ
  let santaGroup: THREE.Group | null = null;
  if (isChristmas) {
    santaGroup = new THREE.Group();
    const sleigh = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.45, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }),
    );
    santaGroup.add(sleigh);

    const santa = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444 }),
    );
    santa.position.set(-0.1, 0.35, 0);
    santaGroup.add(santa);

    const gift = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
    );
    gift.position.set(-0.38, 0.3, 0);
    santaGroup.add(gift);

    const reindeer = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.4, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x92400e }),
    );
    reindeer.position.set(1.25, 0.1, 0);
    santaGroup.add(reindeer);

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );
    nose.position.set(1.6, 0.2, 0);
    santaGroup.add(nose);

    env.add(santaGroup);
  }

  // 季節もののオブジェ（ウッドデッキの脇に配置）
  const seasonalObj = new THREE.Group();
  if (isChristmas) {
    // 大きなクリスマスツリー（左側）
    const treeGroup = new THREE.Group();
    const tTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.35, 1.0, 10),
      trunkMat,
    );
    tTrunk.position.y = 0.5;
    treeGroup.add(tTrunk);
    for (const [y, r, h] of [
      [1.6, 1.4, 1.8],
      [2.7, 1.05, 1.6],
      [3.6, 0.7, 1.3],
    ] as const) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 12),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 }),
      );
      cone.position.y = y;
      cone.castShadow = true;
      treeGroup.add(cone);
    }
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    star.position.y = 4.45;
    treeGroup.add(star);
    treeGroup.position.set(-7.5, 0, 5.5);
    seasonalObj.add(treeGroup);

    // 雪だるま（右側）
    const snowman = new THREE.Group();
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 14), snowMat);
    body.position.y = 0.65;
    body.castShadow = true;
    snowman.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), snowMat);
    head.position.y = 1.55;
    head.castShadow = true;
    snowman.add(head);
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.08, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444 }),
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.22;
    snowman.add(scarf);
    snowman.position.set(7.5, 0, 5.5);
    seasonalObj.add(snowman);
  } else if (isWinter) {
    // 冬（クリスマス以外）: 雪だるま
    const snowman = new THREE.Group();
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 14), snowMat);
    body.position.y = 0.65;
    snowman.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), snowMat);
    head.position.y = 1.55;
    snowman.add(head);
    snowman.position.set(-7.5, 0, 5.5);
    seasonalObj.add(snowman);
  } else if (isSpring) {
    // 春: 桜のシンボルツリー
    const sakura = new THREE.Group();
    const sTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.38, 2.2, 10), trunkMat);
    sTrunk.position.y = 1.1;
    sakura.add(sTrunk);
    const sCrown = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.8 }),
    );
    sCrown.position.y = 2.9;
    sakura.add(sCrown);
    sakura.position.set(-7.5, 0, 5.5);
    seasonalObj.add(sakura);
  } else if (isSummer) {
    // 夏: スイカ＆ひまわり風オブジェ
    const melon = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }),
    );
    melon.position.set(-7.5, 0.55, 5.5);
    seasonalObj.add(melon);
  } else {
    // 秋: ハロウィンかぼちゃ
    const pumpkin = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }),
    );
    pumpkin.scale.set(1.15, 0.85, 1.15);
    pumpkin.position.set(-7.5, 0.55, 5.5);
    seasonalObj.add(pumpkin);
  }
  env.add(seasonalObj);

  // 流れ星（いつでも稀に出現・小さめでキラキラ＆尾付き）
  const meteorGroup = new THREE.Group();
  const meteorCoreMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
  });
  const meteorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), meteorCoreMat);
  meteorGroup.add(meteorCore);

  const meteorTailMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0,
  });
  const meteorTail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 1.3, 8), meteorTailMat);
  // 進行方向 (+Y 基準で lookAt するため、尾は -Y 側へ伸ばす)
  meteorTail.rotation.x = Math.PI;
  meteorTail.position.set(0, -0.68, 0);
  meteorGroup.add(meteorTail);

  const sparkles: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i += 1) {
    const sp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x38bdf8 : 0xbae6fd,
        transparent: true,
        opacity: 0.95,
      }),
    );
    sp.position.set((i % 2 === 0 ? 0.06 : -0.06), -0.22 * (i + 1), (i % 3 === 0 ? 0.04 : -0.04));
    meteorGroup.add(sp);
    sparkles.push(sp);
  }

  const meteorDir = new THREE.Vector3(28, -6, 4).normalize();
  meteorGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), meteorDir);

  meteorGroup.visible = false;
  env.add(meteorGroup);

  scene.add(env);

  return (elapsed: number) => {
    // パーティクル更新
    const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i += 1) {
      let y = posAttr.getY(i);
      let x = posAttr.getX(i);
      if (isSummer) {
        y += Math.sin(elapsed * 1.5 + i) * 0.01;
        x += Math.cos(elapsed * 1.2 + i) * 0.01;
      } else {
        y -= isWinter ? 0.025 : 0.035;
        x += Math.sin(elapsed + i) * 0.008;
        if (y < 0.2) {
          y = 14.5;
          const angle = Math.random() * Math.PI * 2;
          const radius = 11.0 + Math.random() * 9.0;
          x = Math.cos(angle) * radius;
          posAttr.setZ(i, Math.sin(angle) * radius);
        }
      }
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // サンタ＆トナカイの飛行（約 25 秒周期のうち 6 秒間だけ森の上空を横切る）
    if (santaGroup) {
      const santaCycle = elapsed % 25;
      if (santaCycle < 6) {
        const p = santaCycle / 6;
        santaGroup.visible = true;
        santaGroup.position.set(-18 + p * 36, 9.5 + Math.sin(elapsed * 2.5) * 0.35, -6 + Math.sin(p * Math.PI) * 3);
        santaGroup.rotation.y = 0;
      } else {
        santaGroup.visible = false;
      }
    }

    // 流れ星（約 14 秒周期のうち 3.2 秒間かけて弧を描きながらフェードイン・フェードアウト）
    const cycle = elapsed % 14;
    if (cycle < 3.2) {
      const p = cycle / 3.2;
      const fade = Math.sin(p * Math.PI);
      const getMeteorPos = (t: number) =>
        new THREE.Vector3(
          -15 + t * 30,
          8.5 + Math.sin(t * Math.PI) * 2.2 - t * 1.8,
          -12 + t * 4,
        );

      const pos = getMeteorPos(p);
      const nextPos = getMeteorPos(Math.min(1, p + 0.02));
      const tangent = nextPos.sub(pos).normalize();

      meteorGroup.visible = true;
      meteorGroup.position.copy(pos);
      if (tangent.lengthSq() > 0) {
        meteorGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      }

      meteorCoreMat.opacity = fade;
      meteorTailMat.opacity = fade * 0.45;
      meteorCore.rotation.y = elapsed * 8;
      meteorCore.rotation.z = elapsed * 6;
      const pulse = 0.85 + Math.sin(elapsed * 24) * 0.35;
      meteorCore.scale.setScalar(pulse);
      for (let i = 0; i < sparkles.length; i += 1) {
        const sScale = 0.2 + Math.abs(Math.sin(elapsed * 26 + i * 1.9)) * 1.1;
        sparkles[i].scale.setScalar(sScale);
        sparkles[i].rotation.y = elapsed * 10 + i;
        sparkles[i].rotation.z = elapsed * 8 + i;
        (sparkles[i].material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
      }
    } else {
      meteorGroup.visible = false;
    }
  };
}
