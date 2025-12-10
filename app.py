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

# ========== AI STRIPE DETECTION (CLIP) ==========
from transformers import CLIPProcessor, CLIPModel
from PIL import Image
import base64

# Global Model Cache
clip_model = None
clip_processor = None

def load_ai_model():
    global clip_model, clip_processor
    if clip_model is None:
        print("Loading CLIP Model (One-time setup)...")
        # Use a smaller, faster model: standard VIT-B/32
        model_id = "openai/clip-vit-base-patch32"
        clip_model = CLIPModel.from_pretrained(model_id)
        clip_processor = CLIPProcessor.from_pretrained(model_id)
        print("CLIP Framework Loaded.")

def detect_stripes_ai(cv2_image):
    """
    Uses OpenAI CLIP to detect if the image contains warning stripes/markers
    by comparing it against text prompts.
    """
    load_ai_model()

    # Convert CV2 (BGR) to PIL (RGB)
    img_rgb = cv2.cvtColor(cv2_image, cv2.COLOR_BGR2RGB)
    pil_image = Image.fromarray(img_rgb)

    # Define prompts - Positive vs Negative
    # Positive: What we WANT (Contextual stripes)
    # Negative: What usually triggers false positives (Railings, Shadows, Stairs)
    search_labels = [
        "a yellow and black warning stripe pattern",
        "red and white diagonal hazard markings",
        "a black and yellow construction fence",
        "a barber pole stripe",
        "a warning sign with diagonal stripes"
    ]
    
    ignore_labels = [
        "a regular street scene",
        "metal railing",
        "staircase handrail",
        "shadows on the ground",
        "power lines",
        "a car",
        "building windows"
    ]

    all_labels = search_labels + ignore_labels

    # Run Inference
    inputs = clip_processor(
        text=all_labels, 
        images=pil_image, 
        return_tensors="pt", 
        padding=True
    )

    outputs = clip_model(**inputs)
    logits_per_image = outputs.logits_per_image  # image-text similarity score
    probs = logits_per_image.softmax(dim=1)  # softmax to get probabilities

    # Sum up probabilities of POSITIVE labels
    # search_labels indices are 0 to len(search_labels)-1
    positive_prob = probs[0, :len(search_labels)].sum().item()
    
    # Scale to 0-100 score
    # CLIP is quite confident, so even 0.2 is significant if others are low.
    # But usually softmax sums to 1.
    # If positive_prob > 0.5, it means it's MORE likely to be stripes than noise.
    
    score = int(positive_prob * 100)
    
    # Boost logic: If it's very confident (>80%), peg to 99
    if score > 80: score = 95
    # If it's confused (near 50/50), dampen it.
    if score < 40: score = int(score * 0.5)

    return score, positive_prob


# Wrapper to replace old function signature
def detect_diagonal_stripes(img):
    # Call AI
    score, prob = detect_stripes_ai(img)
    
    # CLIP does not produce a visual debug image like the OpenCV method.
    # For compatibility, we can return the original image as a "debug" image,
    # or a blank image, or simply an empty string if not needed.
    # Here, we'll return the original image as a placeholder debug image.
    _, buffer = cv2.imencode('.jpg', img)
    debug_b64 = base64.b64encode(buffer).decode('utf-8')

    return score, debug_b64

if __name__ == '__main__':
    app.run(debug=True, port=8080)
