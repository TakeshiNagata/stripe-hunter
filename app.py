from flask import Flask, render_template
import os

app = Flask(__name__)

# User provided API Key
API_KEY = "AIzaSyBOIap_7Fw_P_FdQCzCe2n6QduyHT8nURk"

@app.route('/')
def index():
    return render_template('index.html', api_key=API_KEY)

if __name__ == '__main__':
    app.run(debug=True, port=8080)
