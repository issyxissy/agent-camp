import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AgentEvent } from '../../types';
import { getAgentColor } from '../../utils/agentColor';
import { ROLE_META, TYPE_ACTION_LABEL, detectRole } from './agentRole';
import { buildCharacterMesh, buildDeskMesh, buildServiceMesh } from './meshBuilders';
import { buildOfficeEnvironment } from './officeEnvironment';
import styles from './OfficeView.module.css';

interface OfficeViewProps {
  events: AgentEvent[];
  onSelectAgent: (name: string) => void;
}

interface ScreenOverlay {
  name: string;
  x: number;
  y: number;
  zIndex: number;
  visible: boolean;
}

function normalizeAgentName(name: string): string {
  const lower = name.toLowerCase();
  return lower === 'user' || lower === 'human' || lower === 'me' ? 'Me' : name;
}

export function OfficeView({ events, onSelectAgent }: OfficeViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [overlays, setOverlays] = useState<ScreenOverlay[]>([]);
  const [recentCollapsed, setRecentCollapsed] = useState(false);
  const cameraStateRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);

  const { agents, latestByAgent, latestEvent, recentEvents, activeAgentSet, pendingLinks } =
    useMemo(() => {
      const agentEvents = events.filter((ev) => ev.type !== 'system');
      const names = new Set<string>();
      const latestMap = new Map<string, AgentEvent>();
      const pendingMap = new Map<string, { from: string; to: string }>();

      for (const ev of agentEvents) {
        const fromName = ev.from ? normalizeAgentName(ev.from) : '';
        const toName = ev.to ? normalizeAgentName(ev.to) : '';
        if (fromName && fromName !== 'All') {
          names.add(fromName);
          latestMap.set(fromName, ev);
        }
        if (toName && toName !== 'All') {
          names.add(toName);
        }
        if ((ev.type === 'delegate' || ev.type === 'question') && fromName && toName && toName !== 'All') {
          pendingMap.set(`${fromName}->${toName}`, { from: fromName, to: toName });
        } else if (ev.type === 'report' && fromName && toName) {
          pendingMap.delete(`${toName}->${fromName}`);
          // 完了報告を出したエージェントが外部サービスやサブエージェントへ投げていた未完了リンクも自動解除
          for (const [key, link] of pendingMap.entries()) {
            if (link.from === fromName) {
              pendingMap.delete(key);
            }
          }
        }
      }

      const activeSet = new Set<string>();
      for (const ev of agentEvents.slice(-3)) {
        if (ev.from && ev.from !== 'All') activeSet.add(normalizeAgentName(ev.from));
        if (ev.to && ev.to !== 'All') activeSet.add(normalizeAgentName(ev.to));
      }

      const latestEv = agentEvents[agentEvents.length - 1] ?? null;
      return {
        agents: Array.from(names),
        latestByAgent: latestMap,
        latestEvent: latestEv,
        recentEvents: agentEvents.slice(-5).reverse(),
        activeAgentSet: activeSet,
        pendingLinks: Array.from(pendingMap.values()),
      };
    }, [events]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || agents.length === 0) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.FogExp2(0x0b1120, 0.035);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    if (cameraStateRef.current) {
      camera.position.copy(cameraStateRef.current.pos);
    } else {
      camera.position.set(0, 3.2, 16.0);
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 4;
    controls.maxDistance = 30;
    if (cameraStateRef.current) {
      controls.target.copy(cameraStateRef.current.target);
    } else {
      controls.target.set(0, 0.8, 0);
    }

    // ライティング
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.4);
    dirLight.position.set(6, 10, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    // 床と3Dグリッド
    const floorGeo = new THREE.CircleGeometry(22, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(36, 36, 0x38bdf8, 0x1e293b);
    grid.position.y = 0.01;
    scene.add(grid);

    const updateEnvironment = buildOfficeEnvironment(scene);

    // エージェント配置（Userは中央、内側の円にOrchestrator、外側の円に専門エージェント）
    const orchestrators = agents.filter((n) => detectRole(n) === 'orchestrator');
    const specialists = agents.filter(
      (n) => detectRole(n) !== 'user' && detectRole(n) !== 'orchestrator',
    );
    const innerRadius = Math.max(4.2, orchestrators.length * 1.35);
    const outerRadius = Math.max(innerRadius + 3.8, specialists.length * 1.45);
    const stationMap = new Map<
      string,
      { pos: THREE.Vector3; char: THREE.Group; seasonal?: THREE.Group }
    >();

    agents.forEach((name) => {
      const role = detectRole(name);
      const colorHex = getAgentColor(name);
      const stationGroup = new THREE.Group();

      let x = 0;
      let z = 0;
      if (role === 'orchestrator') {
        const idx = orchestrators.indexOf(name);
        const angle = (idx / Math.max(1, orchestrators.length)) * Math.PI * 2 - Math.PI / 2;
        x = Math.cos(angle) * innerRadius;
        z = Math.sin(angle) * innerRadius;
        stationGroup.position.set(x, 0, z);
        stationGroup.lookAt(0, 0, 0);
      } else if (role !== 'user') {
        const idx = specialists.indexOf(name);
        const angle = (idx / Math.max(1, specialists.length)) * Math.PI * 2 - Math.PI / 4;
        x = Math.cos(angle) * outerRadius;
        z = Math.sin(angle) * outerRadius;
        stationGroup.position.set(x, 0, z);
        stationGroup.lookAt(0, 0, 0);
      } else {
        stationGroup.position.set(0, 0, 0);
      }

      if (role === 'service') {
        const serviceMesh = buildServiceMesh(colorHex);
        stationGroup.add(serviceMesh);
        scene.add(stationGroup);
        stationMap.set(name, { pos: new THREE.Vector3(x, 1.5, z), char: serviceMesh });
      } else {
        const desk = buildDeskMesh(colorHex, name);
        desk.position.z = 0.55;
        stationGroup.add(desk);

        const char = buildCharacterMesh(role, colorHex);
        char.position.set(0, 0.44, -0.2);
        stationGroup.add(char);

        scene.add(stationGroup);
        stationMap.set(name, {
          pos: new THREE.Vector3(x, 1.5, z),
          char,
          seasonal: desk.userData.seasonal as THREE.Group | undefined,
        });
      }
    });

    // 未完了の依頼（完了報告が返ってくるまで線とボールを継続表示）
    const activePulses: Array<{
      curve: THREE.QuadraticBezierCurve3;
      mesh: THREE.Mesh;
      line: THREE.Line;
      maxLoops?: number;
    }> = [];
    const allLinks: Array<{ from: string; to: string; color: number; maxLoops?: number }> =
      pendingLinks.map((link) => ({
        ...link,
        color: 0x38bdf8,
      }));
    if (latestEvent?.type === 'report' && latestEvent.from && latestEvent.to && latestEvent.to !== 'All') {
      allLinks.push({
        from: normalizeAgentName(latestEvent.from),
        to: normalizeAgentName(latestEvent.to),
        color: 0x22c55e,
        maxLoops: 5,
      });
    }

    for (const link of allLinks) {
      const fromSt = stationMap.get(link.from);
      const toSt = stationMap.get(link.to);
      if (fromSt && toSt) {
        const mid = fromSt.pos.clone().add(toSt.pos).multiplyScalar(0.5);
        mid.y += 1.8;
        const curve = new THREE.QuadraticBezierCurve3(fromSt.pos, mid, toSt.pos);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
        const lineMat = new THREE.LineBasicMaterial({ color: link.color });
        const line = new THREE.Line(lineGeo, lineMat);
        scene.add(line);

        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 12, 12),
          new THREE.MeshBasicMaterial({ color: link.color }),
        );
        scene.add(mesh);
        activePulses.push({ curve, mesh, line, maxLoops: link.maxLoops });
      }
    }

    let desiredCamPos: THREE.Vector3 | null = null;
    let desiredTarget: THREE.Vector3 | null = null;
    if (latestEvent && latestEvent.to !== 'All') {
      const fromSt = stationMap.get(normalizeAgentName(latestEvent.from));
      const toSt = stationMap.get(normalizeAgentName(latestEvent.to));
      if (fromSt && toSt) {
        const mid = fromSt.pos.clone().add(toSt.pos).multiplyScalar(0.5);
        mid.y = 0.8;
        const dir = toSt.pos.clone().sub(fromSt.pos);
        dir.y = 0;
        if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        const dist = Math.max(7.5, dir.length() * 1.35);
        desiredTarget = mid;
        desiredCamPos = mid.clone().add(perp.multiplyScalar(dist)).add(new THREE.Vector3(0, 2.2, 0));
      }
    }

    const onControlsStart = () => {
      desiredCamPos = null;
      desiredTarget = null;
    };
    controls.addEventListener('start', onControlsStart);

    resetCameraRef.current = () => {
      desiredCamPos = new THREE.Vector3(0, 3.2, 16.0);
      desiredTarget = new THREE.Vector3(0, 0.8, 0);
    };

    let animId = 0;
    let lastOverlayHash = '';
    const clock = new THREE.Clock();
    const PULSE_DURATION = 1.5;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      updateEnvironment(elapsed);
      const isAnimating = elapsed < PULSE_DURATION;

      // 発言中のキャラをメッセージ送信直後だけバウンス + 右端季節オブジェのキラキラ回転
      const latestFrom = latestEvent?.from ? normalizeAgentName(latestEvent.from) : null;
      const latestTo = latestEvent?.to ? normalizeAgentName(latestEvent.to) : null;
      for (const [name, st] of stationMap.entries()) {
        const isSpeaking = latestFrom === name;
        const isWorking =
          latestEvent !== null &&
          (latestFrom === name || latestTo === name || latestEvent.to === 'All');
        const baseY = detectRole(name) === 'service' ? 0 : 0.44;
        st.char.position.y =
          baseY + (isSpeaking && isAnimating ? Math.abs(Math.sin(elapsed * 6)) * 0.18 : 0);

        // 業務中のエージェントだけキーボードタイピングアニメーション
        for (const child of st.char.children) {
          if (child.userData.isHand === 'left') {
            child.position.y = isWorking ? 0.36 + Math.abs(Math.sin(elapsed * 12)) * 0.04 : 0.36;
          } else if (child.userData.isHand === 'right') {
            child.position.y = isWorking ? 0.36 + Math.abs(Math.cos(elapsed * 12)) * 0.04 : 0.36;
          }
        }

        if (st.seasonal) {
          st.seasonal.rotation.y = elapsed * 0.8;
          for (const child of st.seasonal.children) {
            if (child.userData.isSpark) {
              const s = 0.5 + 0.7 * Math.abs(Math.sin(elapsed * 3.5 + (child.userData.phase ?? 0)));
              child.scale.setScalar(s);
            }
          }
        }
      }

      // 未完了の依頼ライン・報告ライン上のボールを移動
      for (let i = 0; i < activePulses.length; i += 1) {
        const p = activePulses[i];
        const progress = elapsed * 0.65 + (p.maxLoops !== undefined ? 0 : i * 0.25);
        if (p.maxLoops !== undefined && progress >= p.maxLoops) {
          p.mesh.visible = false;
          p.line.visible = false;
          continue;
        }
        const t = progress % 1;
        p.mesh.position.copy(p.curve.getPointAt(t));
      }

      if (desiredCamPos && desiredTarget) {
        camera.position.lerp(desiredCamPos, 0.06);
        controls.target.lerp(desiredTarget, 0.06);
        if (camera.position.distanceTo(desiredCamPos) < 0.05) {
          desiredCamPos = null;
          desiredTarget = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // 3D座標を2Dスクリーン座標へ投影（座標が変化したときのみReact stateを更新）
      const nextOverlays: ScreenOverlay[] = [];
      let hash = '';
      for (const [name, st] of stationMap.entries()) {
        const headWorldPos = new THREE.Vector3();
        st.char.getWorldPosition(headWorldPos);
        headWorldPos.y += 1.45;
        const proj = headWorldPos.project(camera);
        const visible = proj.z < 1;
        const x = Math.round((proj.x * 0.5 + 0.5) * width);
        const y = Math.round((-proj.y * 0.5 + 0.5) * height);
        const zIndex = Math.max(1, Math.round((1 - proj.z) * 10000));
        hash += `${name}:${x},${y},${visible};`;
        nextOverlays.push({ name, x, y, zIndex, visible });
      }
      if (hash !== lastOverlayHash) {
        lastOverlayHash = hash;
        for (let i = 0; i < nextOverlays.length; i += 1) {
          for (let j = 0; j < i; j += 1) {
            const a = nextOverlays[i];
            const b = nextOverlays[j];
            if (a.visible && b.visible && Math.abs(a.x - b.x) < 110 && Math.abs(a.y - b.y) < 34) {
              a.y -= 36;
            }
          }
        }
        setOverlays(nextOverlays);
      }
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      controls.removeEventListener('start', onControlsStart);
      cameraStateRef.current = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
      };
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [agents, latestEvent, pendingLinks]);

  if (agents.length === 0) {
    return (
      <div className={styles.visualizerFloor}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>✨</div>
          <p className={styles.emptyTitle}>エージェントの稼働を待機しています</p>
          <p className={styles.emptySub}>
            エージェントがタスクを開始すると、ここに Web3D 空間とキャラクターが表示されます。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.visualizerFloor}>
      {latestEvent && (
        <div className={styles.liveBanner}>
          <div className={styles.liveFlow}>
            <span className={styles.liveBadge}>LIVE</span>
            <span className={styles.flowAgent} style={{ color: getAgentColor(latestEvent.from) }}>
              {ROLE_META[detectRole(latestEvent.from)].icon} {latestEvent.from}
            </span>
            <span className={styles.flowAction}>
              が{' '}
              <strong style={{ color: getAgentColor(latestEvent.to) }}>
                {latestEvent.to === 'All' ? '全員' : latestEvent.to}
              </strong>{' '}
              に {TYPE_ACTION_LABEL[latestEvent.type].icon}{' '}
              {TYPE_ACTION_LABEL[latestEvent.type].action}
            </span>
          </div>
          <p className={styles.liveMessage}>{latestEvent.message}</p>
        </div>
      )}

      <div className={styles.canvasWrap}>
        <div ref={mountRef} className={styles.canvasMount} />
        <div className={styles.overlayLayer}>
          {overlays.map((ov) => {
            if (!ov.visible) return null;
            const role = detectRole(ov.name);
            const roleMeta = ROLE_META[role];
            const color = getAgentColor(ov.name);
            const lastEv = latestByAgent.get(ov.name);
            const isSpeaking = latestEvent?.from ? normalizeAgentName(latestEvent.from) === ov.name : false;
            const isTarget =
              latestEvent !== null &&
              ((latestEvent.to ? normalizeAgentName(latestEvent.to) === ov.name : false) || latestEvent.to === 'All');
            const statusText = isSpeaking && latestEvent
              ? `${TYPE_ACTION_LABEL[latestEvent.type].icon} ${TYPE_ACTION_LABEL[latestEvent.type].action}`
              : isTarget && latestEvent
                ? latestEvent.type === 'report'
                  ? `🙏 ありがとう！`
                  : `⚡ ${latestEvent.from} の依頼を対応中`
                : null;

            return (
              <div
                key={ov.name}
                className={styles.overlayWrap}
                style={{ left: `${ov.x}px`, top: `${ov.y}px`, zIndex: ov.zIndex }}
              >
                {statusText && (
                  <div className={`${styles.speechBubble} ${isSpeaking ? styles.speechSpeaking : styles.speechTarget}`}>
                    {statusText}
                  </div>
                )}
                <button
                  type="button"
                  className={`${styles.overlayCard} ${isSpeaking ? styles.overlayActive : ''}`}
                  style={{ borderColor: color }}
                  onClick={() => onSelectAgent(ov.name)}
                  title="クリックで履歴を絞り込み"
                >
                  <div className={styles.overlayTitle}>
                    <span>{roleMeta.icon}</span>
                    <span>{roleMeta.displayName ?? ov.name}</span>
                  </div>
                  {!isTarget && lastEv && activeAgentSet.has(ov.name) && (
                    <div className={styles.overlayMsg}>{lastEv.message}</div>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {recentEvents.length > 0 && (
        <div className={styles.recentSection}>
          <button
            type="button"
            className={styles.recentToggle}
            onClick={() => setRecentCollapsed((v) => !v)}
          >
            <span>直近のやり取り（最新 {recentEvents.length} 件）</span>
            <span>{recentCollapsed ? '＋' : '−'}</span>
          </button>
          {!recentCollapsed && (
            <ul className={styles.recentList}>
              {recentEvents.map((ev) => (
                <li key={ev.id} className={styles.recentItem}>
                  <span className={styles.recentIcon}>{TYPE_ACTION_LABEL[ev.type].icon}</span>
                  <span className={styles.recentAgents}>
                    <strong style={{ color: getAgentColor(ev.from) }}>{ev.from}</strong>
                    {' ➔ '}
                    <strong style={{ color: getAgentColor(ev.to) }}>{ev.to}</strong>
                  </span>
                  <span className={styles.recentMsg}>{ev.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="button"
        className={styles.resetCamBtn}
        onClick={() => resetCameraRef.current?.()}
        title="カメラを全体俯瞰アングルに戻す"
      >
        🎯 全体表示
      </button>
    </div>
  );
}
