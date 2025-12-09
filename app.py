# User provided API Key
API_KEY = "AIzaSyBOIap_7Fw_P_FdQCzCe2n6QduyHT8nURk"

from flask import Flask, render_template, request, jsonify
import cv2
import numpy as np
import requests
import os

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html', api_key=API_KEY)

@app.route('/api/analyze')
def analyze():
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    heading = request.args.get('heading', 0)
    
    if not lat or not lng:
        return jsonify({'error': 'Missing coordinates'}), 400

    # 1. Fetch Image from Street View Static API
    # 640x640 is max free size usually, or standard size
    # We use the server-side API key
    static_url = f"https://maps.googleapis.com/maps/api/streetview?size=640x640&location={lat},{lng}&heading={heading}&pitch=0&key={API_KEY}"
    
    try:
        resp = requests.get(static_url)
        if resp.status_code != 200:
             return jsonify({'error': 'Failed to fetch image'}), 500
        
        image_bytes = np.frombuffer(resp.content, np.uint8)
        img = cv2.imdecode(image_bytes, cv2.IMREAD_COLOR)
        
        if img is None:
             return jsonify({'error': 'Invalid image data'}), 500

        # 2. Analyze Image for Diagonal Stripes
        # Crop to remove car/watermark (bottom 35%)
        h_img, w_img = img.shape[:2]
        crop_img = img[0:int(h_img*0.65), :]
        
        score, debug_img_b64 = detect_diagonal_stripes(crop_img)
        
        return jsonify({
            'score': score,
            'image_url': static_url,
            'debug_image': debug_img_b64
        })
        
    except Exception as e:
        print(f"Error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/scan_surroundings')
def scan_surroundings():
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    
    if not lat or not lng:
        return jsonify({'error': 'Missing coordinates'}), 400

    headings = [0, 45, 90, 135, 180, 225, 270, 315]
    results = []
    
    session = requests.Session()
    
    for h in headings:
        static_url = f"https://maps.googleapis.com/maps/api/streetview?size=640x640&location={lat},{lng}&heading={h}&pitch=0&key={API_KEY}"
        try:
            resp = session.get(static_url)
            if resp.status_code == 200:
                image_bytes = np.frombuffer(resp.content, np.uint8)
                img = cv2.imdecode(image_bytes, cv2.IMREAD_COLOR)
                if img is not None:
                    # Crop center-top (remove 20% from top, 35% from bottom) to avoid distortion and car
                    h_img, w_img = img.shape[:2]
                    margin_top = int(h_img * 0.2)
                    margin_bottom = int(h_img * 0.35)
                    margin_w = int(w_img * 0.2)
                    center_img = img[margin_top:h_img-margin_bottom, margin_w:w_img-margin_w]
                    
                    score, debug_img_b64 = detect_diagonal_stripes(center_img)
                    results.append({'heading': h, 'score': score, 'debug_image': debug_img_b64})
        except Exception as e:
            print(f"Error scanning {h}: {e}")
            continue

    if not results:
        return jsonify({'error': 'Scan failed'}), 500
        
    best = max(results, key=lambda x: x['score'])
    
    return jsonify({
        'best_heading': best['heading'],
        'max_score': best['score'],
        'debug_image': best.get('debug_image', ''),
        'results': results
    })

def detect_diagonal_stripes(img):
    """
    Detects diagonal stripes by analyzing gradient orientations.
    Returns a score from 0 to 100.
    """
    # Grayscale
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # Calculate Gradients (Sobel)
    gx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
    
    # Magnitude and Angle
    mag, angle = cv2.cartToPolar(gx, gy, angleInDegrees=True)
    
    # Threshold to ignore weak edges (noise)
    strong_edges = mag > 50
    
    # Filter for Diagonal Angles (45 degrees +/- 5, 135 degrees +/- 5)
    # 40-50 and 220-230 for 45 deg line
    # 130-140 and 310-320 for 135 deg line
    mask_45 = ((angle > 40) & (angle < 50)) | ((angle > 220) & (angle < 230))
    mask_135 = ((angle > 130) & (angle < 140)) | ((angle > 310) & (angle < 320))
    
    diagonal_edges = strong_edges & (mask_45 | mask_135)
    
    # Create Debug Image (Draw green lines on detected pixels)
    debug_img = img.copy()
    # Create a mask for coloring (BGR: Green = [0, 255, 0])
    # We set pixels where diagonal_edges is True to Green
    debug_img[diagonal_edges] = [0, 255, 0]
    
    # Encode debug image to base64
    _, buffer = cv2.imencode('.jpg', debug_img)
    import base64
    debug_b64 = base64.b64encode(buffer).decode('utf-8')
    
    # Calculate Ratio
    total_pixels = img.shape[0] * img.shape[1]
    diagonal_pixel_count = np.sum(diagonal_edges)
    
    ratio = diagonal_pixel_count / total_pixels
    score = min(100, int(ratio * 2000)) 
    
    return score, debug_b64

if __name__ == '__main__':
    app.run(debug=True, port=8080)
