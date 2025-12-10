let map;
let service;
let markers = [];
let infoWindow;
let panorama;
let geocoder;

function initMap() {
    // Center of Osaka
    const osaka = new google.maps.LatLng(34.6937, 135.5023);

    map = new google.maps.Map(document.getElementById('map'), {
        center: osaka,
        zoom: 12,
        disableDefaultUI: true, // Clean look
        styles: [
            { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
            {
                featureType: "administrative.locality",
                elementType: "labels.text.fill",
                stylers: [{ color: "#d59563" }],
            },
            {
                featureType: "poi",
                elementType: "labels.text.fill",
                stylers: [{ color: "#d59563" }],
            },
            {
                featureType: "poi.park",
                elementType: "geometry",
                stylers: [{ color: "#263c3f" }],
            },
            {
                featureType: "poi.park",
                elementType: "labels.text.fill",
                stylers: [{ color: "#6b9a76" }],
            },
            {
                featureType: "road",
                elementType: "geometry",
                stylers: [{ color: "#38414e" }],
            },
            {
                featureType: "road",
                elementType: "geometry.stroke",
                stylers: [{ color: "#212a37" }],
            },
            {
                featureType: "road",
                elementType: "labels.text.fill",
                stylers: [{ color: "#9ca5b3" }],
            },
            {
                featureType: "road.highway",
                elementType: "geometry",
                stylers: [{ color: "#746855" }],
            },
            {
                featureType: "road.highway",
                elementType: "geometry.stroke",
                stylers: [{ color: "#1f2835" }],
            },
            {
                featureType: "road.highway",
                elementType: "labels.text.fill",
                stylers: [{ color: "#f3d19c" }],
            },
            {
                featureType: "transit",
                elementType: "geometry",
                stylers: [{ color: "#2f3948" }],
            },
            {
                featureType: "transit.station",
                elementType: "labels.text.fill",
                stylers: [{ color: "#d59563" }],
            },
            {
                featureType: "water",
                elementType: "geometry",
                stylers: [{ color: "#17263c" }],
            },
            {
                featureType: "water",
                elementType: "labels.text.fill",
                stylers: [{ color: "#515c6d" }],
            },
            {
                featureType: "water",
                elementType: "labels.text.stroke",
                stylers: [{ color: "#17263c" }],
            },
        ],
    });

    service = new google.maps.places.PlacesService(map);
    infoWindow = new google.maps.InfoWindow();

    // Initialize Street View (hidden initially)
    panorama = new google.maps.StreetViewPanorama(
        document.getElementById("street-view-container"),
        {
            position: osaka,
            pov: {
                heading: 34,
                pitch: 10,
            },
        }
    );
    map.setStreetView(panorama);

    // Init Geocoder
    geocoder = new google.maps.Geocoder();
}

function updateLocation() {
    const input = document.getElementById('targetLocation');
    const locationName = input.value;
    const btn = document.querySelector('button[onclick="updateLocation()"]');

    if (!locationName) return;

    // UI Feedback: Loading
    const originalContent = btn.innerHTML;
    btn.innerHTML = '⏳';
    btn.disabled = true;

    // Use Geocoding API (Restored)
    if (!geocoder) geocoder = new google.maps.Geocoder();

    geocoder.geocode({ 'address': locationName }, function (results, status) {
        if (status === 'OK' && results && results[0]) {
            if (results[0].geometry.viewport) {
                map.fitBounds(results[0].geometry.viewport);
            } else {
                map.setCenter(results[0].geometry.location);
                map.setZoom(13);
            }

            // UI Feedback: Success
            btn.innerHTML = '✅';
            btn.classList.add('bg-green-600', 'text-white');
            btn.classList.remove('bg-gray-700', 'hover:bg-yellow-400');

            setTimeout(() => {
                btn.innerHTML = originalContent;
                btn.disabled = false;
                btn.classList.remove('bg-green-600', 'text-white');
                btn.classList.add('bg-gray-700', 'hover:bg-yellow-400');
            }, 2000);

        } else {
            console.error('Geocode failed: ' + status);
            // UI Feedback: Error
            btn.innerHTML = '❌';
            btn.classList.add('bg-red-600', 'text-white');

            setTimeout(() => {
                btn.innerHTML = originalContent;
                btn.disabled = false;
                btn.classList.remove('bg-red-600', 'text-white');
            }, 2000);

            if (status === 'REQUEST_DENIED') {
                alert('Error: API Key may not support Geocoding. Check Cloud Console.');
            } else {
                alert('Location not found: ' + status);
            }
        }
    });
}

function handleCustomSearch() {
    const query = document.getElementById('customSearch').value;
    if (query) {
        searchPattern(query);
    }
}

function searchPattern(keyword) {
    const loading = document.getElementById('loading');
    loading.classList.remove('hidden');

    // Clear old markers
    clearMarkers();
    currentPlaces = []; // Reset storage

    // Clear results list
    const resultsContainer = document.getElementById('results-container');
    resultsContainer.innerHTML = '';

    // Get target location from input
    const locationVal = document.getElementById('targetLocation').value || "Osaka";

    const request = {
        query: `${keyword} in ${locationVal}`,
        fields: ['name', 'geometry', 'formatted_address', 'place_id'],
    };

    service.textSearch(request, (results, status) => {
        loading.classList.add('hidden');
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {

            // Store for Auto Hunter
            currentPlaces = results;

            // Show Auto Hunter Header
            const header = document.getElementById('results-header');
            const count = document.getElementById('results-count');
            const empty = document.getElementById('empty-state');

            header.classList.remove('hidden');
            empty.classList.add('hidden');
            count.innerText = `${results.length} SPOTS FOUND`;

            // Adjust map bounds to show all results
            const bounds = new google.maps.LatLngBounds();

            results.forEach((place) => {
                createMarker(place);
                createResultCard(place);
                bounds.extend(place.geometry.location);
            });

            map.fitBounds(bounds);

        } else {
            const resultsContainer = document.getElementById('results-container');
            resultsContainer.innerHTML = `<div class="text-red-400 text-center mt-4">No results found for "${keyword}"</div>`;
        }
    });
}

function createMarker(place) {
    if (!place.geometry || !place.geometry.location) return;

    const marker = new google.maps.Marker({
        map,
        position: place.geometry.location,
        title: place.name,
        animation: google.maps.Animation.DROP,
        icon: {
            url: "http://maps.google.com/mapfiles/ms/icons/yellow-dot.png"
        }
    });

    marker.addListener("click", () => {
        openStreetView(place.geometry.location);
        map.setCenter(place.geometry.location);
    });

    markers.push(marker);
}

function clearMarkers() {
    markers.forEach(m => m.setMap(null));
    markers = [];
}

function createResultCard(place) {
    const container = document.getElementById('results-container');

    const card = document.createElement('div');
    card.id = `card-${place.place_id}`;
    card.className = 'bg-gray-700/50 hover:bg-gray-700 p-3 rounded mb-3 cursor-pointer transition-colors border border-gray-600 hover:border-yellow-400 group';

    card.innerHTML = `
        <div class="flex justify-between items-start">
            <div>
                <h3 class="font-bold text-yellow-400 group-hover:text-yellow-300 text-sm">${place.name}</h3>
                <p class="text-xs text-gray-300 mt-1 truncate">${place.formatted_address}</p>
                <div id="score-${place.place_id}" class="hidden mt-2 text-xs font-bold text-white bg-black/50 px-2 py-1 rounded inline-block">
                    Pending...
                </div>
            </div>
            <span class="text-xs bg-black/30 px-1 rounded text-gray-400">ID: ${place.place_id.substring(0, 4)}</span>
        </div>
    `;

    card.onclick = () => {
        map.panTo(place.geometry.location);
        map.setZoom(18);
        openStreetView(place.geometry.location);
    };

    container.appendChild(card);
}

function openStreetView(location) {
    const modal = document.getElementById('street-view-modal');
    modal.classList.remove('hidden');

    panorama.setPosition(location);
    panorama.setVisible(true);
}

function closeStreetView() {
    document.getElementById('street-view-modal').classList.add('hidden');
    panorama.setVisible(false);
}


async function analyzeCurrentView() {
    if (!panorama || !panorama.getVisible()) return;

    const btn = document.querySelector('button[onclick="analyzeCurrentView()"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<span class="animate-spin">⚙️</span> PROCESSING...';
    btn.disabled = true;

    try {
        const pos = panorama.getPosition();
        const pov = panorama.getPov();

        const response = await fetch(`/api/analyze?lat=${pos.lat()}&lng=${pos.lng()}&heading=${pov.heading}`);
        const data = await response.json();

        const resultDiv = document.getElementById('analysis-result');
        const scoreValue = document.getElementById('score-value');
        const scoreBar = document.getElementById('score-bar');

        resultDiv.classList.remove('hidden');

        // Count up animation
        let currentScore = 0;
        const targetScore = data.score;
        const duration = 1000;
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Ease out
            const ease = 1 - Math.pow(1 - progress, 3);

            currentScore = Math.floor(targetScore * ease);
            scoreValue.innerText = currentScore;
            scoreBar.style.width = `${currentScore}%`;

            // Color based on score
            if (currentScore > 70) {
                scoreValue.className = "text-xl font-bold text-red-500 animate-pulse";
            } else if (currentScore > 40) {
                scoreValue.className = "text-xl font-bold text-yellow-400";
            } else {
                scoreValue.className = "text-xl font-bold text-gray-400";
            }

            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);

    } catch (e) {
        console.error(e);
        alert('Analysis failed');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}


async function autoScan() {
    if (!panorama || !panorama.getVisible()) return;

    const btn = document.querySelector('button[onclick="autoScan()"]');
    const originalContent = btn.innerHTML;
    btn.innerHTML = '<span class="animate-spin">🔄</span> SCANNING...';
    btn.disabled = true;
    btn.classList.remove('animate-pulse');

    try {
        const pos = panorama.getPosition();

        // Call Backend
        const response = await fetch(`/api/scan_surroundings?lat=${pos.lat()}&lng=${pos.lng()}`);
        const data = await response.json();

        if (data.error) throw new Error(data.error);

        // Determine rotation direction (shortest path)
        const currentHeading = panorama.getPov().heading;
        const targetHeading = data.best_heading;

        // Simple rotation animation
        panorama.setPov({
            heading: targetHeading,
            pitch: 0
        });

        // Show result automatically
        const scoreValue = document.getElementById('score-value');
        const scoreBar = document.getElementById('score-bar');
        const resultDiv = document.getElementById('analysis-result');

        resultDiv.classList.remove('hidden');
        scoreValue.innerText = data.max_score;
        scoreBar.style.width = `${data.max_score}%`;

        if (data.max_score > 70) {
            scoreValue.className = "text-xl font-bold text-red-500 animate-pulse";
            // Auto Zoom in for "Close Up" if score is high
            setTimeout(() => {
                panorama.setZoom(3);
            }, 1000);
        } else {
            scoreValue.className = "text-xl font-bold text-yellow-400";
            panorama.setZoom(1); // Reset zoom if low score
        }

        // Store debug image
        if (data.debug_image) {
            const debugImg = document.getElementById('debug-image');
            debugImg.src = `data:image/jpeg;base64,${data.debug_image}`;
        }

    } catch (e) {
        console.error(e);
        alert('Scan failed: ' + e.message);
    } finally {
        btn.innerHTML = originalContent;
        btn.disabled = false;
    }
}

function toggleDebugView() {
    const overlay = document.getElementById('debug-view-overlay');
    if (overlay.classList.contains('hidden')) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}


window.initMap = initMap;
window.handleCustomSearch = handleCustomSearch;
window.searchPattern = searchPattern;
window.closeStreetView = closeStreetView;
window.analyzeCurrentView = analyzeCurrentView;
window.autoScan = autoScan;
window.updateLocation = updateLocation;
window.toggleDebugView = toggleDebugView;
window.scanAllResults = scanAllResults;

// Store results for auto scan
let currentPlaces = [];


// Auto Hunter Logic (Final)
async function scanAllResults() {
    const btn = document.querySelector('button[onclick="scanAllResults()"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = '⚡ RUNNING...';
    btn.disabled = true;

    for (let place of currentPlaces) {
        const card = document.getElementById(`card-${place.place_id}`);
        const scoreBadge = document.getElementById(`score-${place.place_id}`);

        if (!card || !scoreBadge) continue;

        scoreBadge.classList.remove('hidden');
        scoreBadge.innerText = 'Analyzing...';
        scoreBadge.className = "mt-2 text-xs font-bold text-gray-300 bg-gray-600 px-2 py-1 rounded inline-block animate-pulse";

        try {
            // Get location
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();

            // Use scan_surroundings for accuracy as requested ("Roller Strategy")
            // This endpoint scans 8 directions, which is slow but accurate.
            const response = await fetch(`/api/scan_surroundings?lat=${lat}&lng=${lng}`);
            const data = await response.json();

            if (data.max_score !== undefined) {
                const score = data.max_score;
                scoreBadge.innerText = `Score: ${score}`;
                scoreBadge.classList.remove('animate-pulse');

                if (score >= 40) {
                    // High Score
                    card.classList.add('border-green-500', 'bg-green-900/20');
                    card.classList.remove('border-gray-600', 'bg-gray-700/50');
                    scoreBadge.className = "mt-2 text-xs font-bold text-white bg-green-600 px-2 py-1 rounded inline-block";
                } else {
                    // Low Score - DIM IT
                    card.style.opacity = '0.3';
                    scoreBadge.className = "mt-2 text-xs font-bold text-gray-500 bg-black/30 px-2 py-1 rounded inline-block";
                }
            } else {
                scoreBadge.innerText = 'Error';
                scoreBadge.className = "mt-2 text-xs font-bold text-red-400 bg-black/30 px-2 py-1 rounded inline-block";
            }

        } catch (e) {
            console.error(e);
            scoreBadge.innerText = 'Failed';
        }

        // Small delay to prevent API flooding
        await new Promise(r => setTimeout(r, 500));
    }

    btn.innerHTML = originalText;
    btn.disabled = false;
    alert('Auto Scan Completed!');
}
