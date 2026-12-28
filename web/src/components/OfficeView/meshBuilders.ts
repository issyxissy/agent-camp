import * as THREE from 'three';
import type { AgentRole } from './agentRole';
import { buildSeasonalProp } from './seasonalProps';

export function buildServiceMesh(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const color = new THREE.Color(colorHex);

  // 台座
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.55, 0.14, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
  );
  base.position.y = 0.07;
  group.add(base);

  // 浮遊する光るクリスタル（外部サービスアイコン）
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.4,
    }),
  );
  crystal.position.y = 0.85;
  crystal.castShadow = true;
  group.add(crystal);

  return group;
}

export function buildCharacterMesh(role: AgentRole, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const color = new THREE.Color(colorHex);

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 16), bodyMat);
  body.position.y = 0.35;
  body.castShadow = true;
  group.add(body);

  // 座った状態の足（左右2本）
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.42, 10);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.13, -0.16, 0.22);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.13;
  group.add(leftLeg, rightLeg);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 20), headMat);
  head.position.y = 0.92;
  head.castShadow = true;
  group.add(head);

  // 左右の手（タイピング用）
  const armMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), armMat);
  leftHand.position.set(-0.18, 0.36, 0.38);
  leftHand.userData.isHand = 'left';
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), armMat);
  rightHand.position.set(0.18, 0.36, 0.38);
  rightHand.userData.isHand = 'right';
  group.add(leftHand, rightHand);

  // 目
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
  leftEye.position.set(-0.09, 0.94, 0.23);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.09;
  group.add(leftEye, rightEye);

  // 役割別アクセサリ
  if (role === 'orchestrator') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.3,
      metalness: 0.6,
      roughness: 0.2,
    });
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 6), crownMat);
    crown.position.y = 1.24;
    group.add(crown);
  } else if (role === 'frontend') {
    const beretMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.1, 16), beretMat);
    beret.position.set(0.03, 1.16, 0);
    beret.rotation.z = -0.15;
    group.add(beret);
  } else if (role === 'backend') {
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      helmetMat,
    );
    helmet.position.y = 0.94;
    group.add(helmet);
  }

  return group;
}

export function buildDeskMesh(colorHex: string, name: string): THREE.Group {
  const desk = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.2 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.9), topMat);
  top.position.y = 0.7;
  top.castShadow = true;
  top.receiveShadow = true;
  desk.add(top);

  const legGeo = new THREE.BoxGeometry(0.08, 0.7, 0.08);
  const legPositions: [number, number, number][] = [
    [-0.65, 0.35, -0.35],
    [0.65, 0.35, -0.35],
    [-0.65, 0.35, 0.35],
    [0.65, 0.35, 0.35],
  ];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    desk.add(leg);
  }

  // PC モニター
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.05), screenMat);
  monitor.position.set(0, 1.05, 0.15);
  monitor.castShadow = true;
  desk.add(monitor);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.08), legMat);
  stand.position.set(0, 0.82, 0.15);
  desk.add(stand);

  // キーボード
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.025, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
  );
  keyboard.position.set(0, 0.76, -0.15);
  desk.add(keyboard);

  // オフィスチェア（デスクの反対側）
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.5), chairMat);
  seat.position.set(0, 0.42, -0.75);
  seat.castShadow = true;
  desk.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.08), chairMat);
  backrest.position.set(0, 0.7, -0.98);
  backrest.castShadow = true;
  desk.add(backrest);

  // 椅子の支柱と脚（床に接地）
  const chairPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10), legMat);
  chairPole.position.set(0, 0.2, -0.75);
  desk.add(chairPole);

  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12), legMat);
  chairBase.position.set(0, 0.025, -0.75);
  desk.add(chairBase);

  // デスク左端: 5種類の小物からエージェント名に応じて配置
  let nameHash = 0;
  for (let i = 0; i < name.length; i += 1) {
    nameHash = (nameHash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const propKind = nameHash % 5;

  if (propKind === 0) {
    // ミニ観葉植物
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.05, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.7 }),
    );
    pot.position.set(-0.52, 0.79, 0.12);
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }),
    );
    leaf.position.set(-0.52, 0.89, 0.12);
    desk.add(pot, leaf);
  } else if (propKind === 1) {
    // マグカップ
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.045, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
    );
    mug.position.set(-0.52, 0.795, 0.12);
    const coffee = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.01, 12),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.2 }),
    );
    coffee.position.set(-0.52, 0.84, 0.12);
    desk.add(mug, coffee);
  } else if (propKind === 2) {
    // 積み上げた技術書（3冊）
    const bookColors = [0x3b82f6, 0xef4444, 0xf59e0b];
    bookColors.forEach((bc, idx) => {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.035, 0.12),
        new THREE.MeshStandardMaterial({ color: bc, roughness: 0.5 }),
      );
      book.position.set(-0.52, 0.768 + idx * 0.036, 0.12);
      book.rotation.y = idx * 0.15;
      desk.add(book);
    });
  } else if (propKind === 3) {
    // ミニデスクランプ
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 }),
    );
    base.position.set(-0.52, 0.76, 0.12);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 }),
    );
    pole.position.set(-0.52, 0.85, 0.12);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.08, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.5,
      }),
    );
    shade.position.set(-0.52, 0.94, 0.12);
    desk.add(base, pole, shade);
  } else {
    // ペン立て
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.04, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 }),
    );
    cup.position.set(-0.52, 0.8, 0.12);
    const pen1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8 }),
    );
    pen1.position.set(-0.53, 0.86, 0.12);
    pen1.rotation.z = 0.15;
    const pen2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0xf472b6 }),
    );
    pen2.position.set(-0.51, 0.86, 0.12);
    pen2.rotation.z = -0.15;
    desk.add(cup, pen1, pen2);
  }

  // デスク右端: 季節の置物（月別自動切り替え）
  const seasonal = buildSeasonalProp(new Date().getMonth() + 1);
  seasonal.position.set(0.52, 0.75, 0.12);
  desk.add(seasonal);
  desk.userData.seasonal = seasonal;

  return desk;
}
