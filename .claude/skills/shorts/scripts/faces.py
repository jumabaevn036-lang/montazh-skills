"""Поиск лица: новый mediapipe (Tasks API) вместо удалённого mp.solutions. Модель лежит рядом, интернет не нужен.

find_faces(bgr) -> [(xmin, ymin, w, h)] в долях кадра. Модель «ближняя», поэтому мелкие лица ищем ещё и по
перекрывающимся квадратам кадра.
"""
import os

import cv2
import mediapipe as mp
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision

_det = None


def _detector():
    global _det
    if _det is None:
        # буфер, а не путь: mediapipe не всегда открывает пути с кириллицей
        buf = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "blaze_face_short_range.tflite"), "rb").read()
        _det = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(
            base_options=mpt.BaseOptions(model_asset_buffer=buf), min_detection_confidence=0.6))
    return _det


def _run(bgr):
    img = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).copy())
    return [(d.bounding_box.origin_x, d.bounding_box.origin_y, d.bounding_box.width, d.bounding_box.height)
            for d in _detector().detect(img).detections]


def _iou(a, b):
    ix = max(0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    iy = max(0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    i = ix * iy
    return i / (a[2] * a[3] + b[2] * b[3] - i or 1)


def find_faces(bgr):
    h, w = bgr.shape[:2]
    boxes = _run(bgr)
    if not boxes:
        s = min(h, w)
        for side in (s, s // 2):
            for y in sorted({*range(0, h - side + 1, max(1, side // 2)), h - side}):
                for x in sorted({*range(0, w - side + 1, max(1, side // 2)), w - side}):
                    for (bx, by, bw, bh) in _run(bgr[y:y + side, x:x + side]):
                        b = (bx + x, by + y, bw, bh)
                        if all(_iou(b, o) < 0.3 for o in boxes):
                            boxes.append(b)
            if boxes:
                break
    return [(x / w, y / h, bw / w, bh / h) for x, y, bw, bh in boxes]
