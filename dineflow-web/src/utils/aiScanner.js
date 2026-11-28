let modelPromise = null;

export async function getDetector() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await import('@tensorflow/tfjs');
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      return cocoSsd.load({ base: 'lite_mobilenet_v2' });
    })();
  }
  return modelPromise;
}

/**
 * Runs COCO-SSD person detection on an HTMLVideoElement or HTMLImageElement
 * and maps detected people to table zones (percentages 0..100).
 */
export async function scanCameraZones(mediaEl, zones = []) {
  if (!mediaEl) {
    throw new Error('No live video or image element available to scan.');
  }
  const width = mediaEl.videoWidth || mediaEl.naturalWidth || mediaEl.clientWidth;
  const height = mediaEl.videoHeight || mediaEl.naturalHeight || mediaEl.clientHeight;
  if (!width || !height) {
    throw new Error('Camera feed is not ready yet. Wait a second and try again.');
  }

  const model = await getDetector();
  const predictions = await model.detect(mediaEl);

  const people = predictions
    .filter((p) => p.class === 'person' && p.score >= 0.35)
    .map((p, idx) => {
      const [bx, by, bw, bh] = p.bbox;
      const x = (bx / width) * 100;
      const y = (by / height) * 100;
      const w = (bw / width) * 100;
      const h = (bh / height) * 100;
      // Foot/seat anchor point: horizontal center, 75% down the bounding box
      const cx = x + w / 2;
      const cy = y + h * 0.75;
      return {
        id: idx + 1,
        score: Math.round(p.score * 100),
        x,
        y,
        w,
        h,
        cx,
        cy,
        tag: `Person ${Math.round(p.score * 100)}%`,
      };
    });

  const countsByTable = {};
  zones.forEach((z) => {
    countsByTable[z.label] = 0;
  });

  people.forEach((p) => {
    // Check center-bottom anchor or center overlap with any zone
    const centerX = p.x + p.w / 2;
    const centerY = p.y + p.h / 2;
    for (const z of zones) {
      const inFoot =
        p.cx >= z.x && p.cx <= z.x + z.w && p.cy >= z.y && p.cy <= z.y + z.h;
      const inCenter =
        centerX >= z.x && centerX <= z.x + z.w && centerY >= z.y && centerY <= z.y + z.h;
      if (inFoot || inCenter) {
        countsByTable[z.label] = (countsByTable[z.label] || 0) + 1;
        p.table = z.label;
        break;
      }
    }
  });

  return { people, countsByTable, scannedAt: Date.now() };
}
