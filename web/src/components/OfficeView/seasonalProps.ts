import * as THREE from 'three';

export function buildSeasonalProp(month: number): THREE.Group {
  const prop = new THREE.Group();
  const addMesh = (
    geo: THREE.BufferGeometry,
    color: number,
    y: number,
    x = 0,
    z = 0,
    emissive = 0x000000,
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.45,
      emissive,
      emissiveIntensity: emissive ? 0.35 : 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    prop.add(m);
  };

  switch (month) {
    case 1: // 鏡餅
      addMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), 0xf8fafc, 0.04);
      addMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 12), 0xf8fafc, 0.11);
      addMesh(new THREE.SphereGeometry(0.035, 10, 10), 0xf97316, 0.16);
      break;
    case 2: // 雪だるま
      addMesh(new THREE.SphereGeometry(0.09, 12, 12), 0xf8fafc, 0.09);
      addMesh(new THREE.SphereGeometry(0.065, 12, 12), 0xf8fafc, 0.22);
      addMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 12), 0xef4444, 0.16);
      break;
    case 3: // 桜
      addMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.08, 10), 0x78350f, 0.04);
      addMesh(new THREE.DodecahedronGeometry(0.11, 0), 0xf9a8d4, 0.16);
      break;
    case 4: // チューリップ
      addMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.08, 10), 0x9a3412, 0.04);
      addMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6), 0x16a34a, 0.12);
      addMesh(new THREE.ConeGeometry(0.055, 0.09, 8), 0xf43f5e, 0.2);
      break;
    case 5: // こいのぼり
      addMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), 0x94a3b8, 0.14);
      addMesh(new THREE.BoxGeometry(0.16, 0.06, 0.02), 0x3b82f6, 0.24, 0.08);
      addMesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), 0xef4444, 0.16, 0.06);
      break;
    case 6: // あじさい
      addMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.08, 10), 0x334155, 0.04);
      addMesh(new THREE.DodecahedronGeometry(0.11, 0), 0x818cf8, 0.15);
      break;
    case 7: // ひまわり
      addMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.08, 10), 0x78350f, 0.04);
      addMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), 0x16a34a, 0.12);
      addMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 12), 0xfacc15, 0.22);
      break;
    case 8: // スイカ
      addMesh(new THREE.SphereGeometry(0.1, 14, 14), 0x16a34a, 0.1);
      break;
    case 9: // お月見団子
      addMesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), 0x9a3412, 0.025);
      addMesh(new THREE.SphereGeometry(0.04, 10, 10), 0xf8fafc, 0.08, -0.04, 0);
      addMesh(new THREE.SphereGeometry(0.04, 10, 10), 0xf8fafc, 0.08, 0.04, 0);
      addMesh(new THREE.SphereGeometry(0.04, 10, 10), 0xf8fafc, 0.14, 0, 0);
      break;
    case 10: // ハロウィンカボチャ
      addMesh(new THREE.SphereGeometry(0.1, 12, 12), 0xf97316, 0.09);
      addMesh(new THREE.CylinderGeometry(0.018, 0.022, 0.05, 6), 0x15803d, 0.2);
      break;
    case 11: // 紅葉
      addMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.08, 10), 0x451a03, 0.04);
      addMesh(new THREE.DodecahedronGeometry(0.11, 0), 0xea580c, 0.16);
      break;
    case 12: // クリスマスツリー
    default:
      addMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 8), 0x78350f, 0.03);
      addMesh(new THREE.ConeGeometry(0.12, 0.24, 10), 0x15803d, 0.17);
      addMesh(new THREE.OctahedronGeometry(0.035, 0), 0xfbbf24, 0.31, 0, 0, 0xf59e0b);
      break;
  }
  // キラキラパーティクル（3粒）
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.018, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    spark.position.set(Math.cos(angle) * 0.14, 0.18 + i * 0.06, Math.sin(angle) * 0.14);
    spark.userData.isSpark = true;
    spark.userData.phase = i * 2.1;
    prop.add(spark);
  }
  prop.userData.isSeasonal = true;

  return prop;
}
