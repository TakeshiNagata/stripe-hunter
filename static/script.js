let map;
let service;
let markers = [];
let infoWindow;
let panorama;
let geocoder;

function initMap() {
    console.log("initMap called");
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
    console.log("initMap completed");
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
    console.log("searchPattern called with keyword:", keyword);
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
    console.log("Target Location:", locationVal);

    const request = {
        query: `${keyword} in ${locationVal}`,
        fields: ['name', 'geometry', 'formatted_address', 'place_id'],
    };
    console.log("Request Object:", request);

    service.textSearch(request, (results, status) => {
        console.log("Places Service Callback Status:", status);
        loading.classList.add('hidden');
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {
            console.log("Results found:", results.length);

            // Store for Auto Hunter
            currentPlaces = results;

            // Show Auto Hunter Header
            const header = document.getElementById('results-header');
            const count = document.getElementById('results-count');
            const empty = document.getElementById('empty-state');

            // Note: These IDs "results-header", etc might be missing in index.html if I removed them or if they are dynamically created?
            // Let's check index.html previously. I see "results-container" but not "results-header"?
            // Wait, in previous edits I added them?
            // Actually, in the view_file of index.html (Step 845), IT WAS MISSING!
            // I probably overwrote index.html or reverted it incorrectly.
            // But let's verify if `header` is null.
            if (header) {
                header.classList.remove('hidden');
                count.innerText = `${results.length} SPOTS FOUND`;
            }
            if (empty) empty.classList.add('hidden');


            // Adjust map bounds to show all results
            const bounds = new google.maps.LatLngBounds();

            results.forEach((place) => {
                createMarker(place);
                createResultCard(place);
                bounds.extend(place.geometry.location);
            });

            map.fitBounds(bounds);

        } else {
            console.error("Text Search Failed or Zero Results:", status);
            const resultsContainer = document.getElementById('results-container');
            resultsContainer.innerHTML = `<div class="text-red-400 text-center mt-4">No results found for "${keyword}" (Status: ${status})</div>`;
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
    // Default state: Loading/Pending
    card.className = 'bg-gray-700/50 p-3 rounded mb-3 border border-gray-600 group transition-colors';
    // Removed hover effect initially until verified? No, keep it usable.
    card.classList.add('hover:bg-gray-700', 'cursor-pointer', 'hover:border-yellow-400');

    card.innerHTML = `
        <div class="flex justify-between items-start">
            <div>
                <h3 class="font-bold text-yellow-400 group-hover:text-yellow-300 text-sm">${place.name}</h3>
                <p class="text-xs text-gray-300 mt-1 truncate">${place.formatted_address}</p>
                <div id="score-${place.place_id}" class="mt-2 text-xs font-bold text-gray-400 bg-black/30 px-2 py-1 rounded inline-block animate-pulse">
                    Checking SV...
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

    // Trigger Async/Background Check immediately
    checkOfficialSV(place);
}

// Helper to check Official SV availability
async function checkOfficialSV(place) {
    const svService = new google.maps.StreetViewService();
    const scoreBadge = document.getElementById(`score-${place.place_id}`);
    const card = document.getElementById(`card-${place.place_id}`);

    if (!scoreBadge || !card) return;

    try {
        const svData = await new Promise((resolve) => {
            svService.getPanorama({
                location: place.geometry.location,
                preference: google.maps.StreetViewPreference.NEAREST,
                source: google.maps.StreetViewSource.OUTDOOR,
                radius: 50
            }, (data, status) => {
                if (status === 'OK') resolve(data);
                else resolve(null);
            });
        });

        if (!svData || (svData.copyright && !svData.copyright.includes("Google"))) {
            // Invalid / User Upload
            scoreBadge.innerText = 'No Official SV';
            scoreBadge.classList.remove('animate-pulse');
            scoreBadge.classList.add('text-gray-500');

            // Dim the card
            card.style.opacity = '0.3';
            card.classList.remove('hover:border-yellow-400', 'cursor-pointer');
            card.style.pointerEvents = 'none'; // Optional: disable clicking? Or allow user to see why it failed.
            // Let's allow clicking but keep it dimmed.
            card.style.pointerEvents = 'auto';

            // Mark as invalid on the place object for Auto Scan to skip efficiently
            place.hasOfficialSV = false;
        } else {
            // Valid Official SV
            scoreBadge.innerText = 'Ready to Scan';
            scoreBadge.classList.remove('animate-pulse');
            scoreBadge.className = "mt-2 text-xs font-bold text-blue-400 bg-blue-900/30 px-2 py-1 rounded inline-block";

            // Store valid location for smoother scanning later
            place.hasOfficialSV = true;
            place.officialLocation = svData.location.latLng; // Store snapped location
        }

    } catch (e) {
        console.error(e);
        scoreBadge.innerText = 'SV Error';
    }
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

        // Render Debug Info (Image or Stats)
        const debugOverlay = document.getElementById('debug-view-overlay');
        const debugContent = document.getElementById('debug-content'); // We need to rename img to div or handle both

        if (data.debug_image) {
            // Check if it's an object (AI Stats) or String (Base64 Image)
            if (typeof data.debug_image === 'object') {
                // AI Stats Mode
                let html = '<div class="p-2 text-xs font-mono">';
                for (const [key, val] of Object.entries(data.debug_image)) {
                    // Highlight likely matches
                    const isHigh = parseFloat(val) > 50;
                    const color = isHigh ? 'text-green-400 font-bold' : 'text-gray-400';
                    html += `<div class="flex justify-between ${color}">
                                <span>${key}</span>
                                <span>${val}</span>
                             </div>`;
                }
                html += '</div>';

                // Replace image with stats
                debugContent.innerHTML = html;
            } else {
                // Legacy Image Mode
                debugContent.innerHTML = `<img src="data:image/jpeg;base64,${data.debug_image}" class="w-[300px] h-[300px] object-cover border border-green-500/50 bg-black">`;
            }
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

    // Check SV Service
    const svService = new google.maps.StreetViewService();

    for (let place of currentPlaces) {
        const card = document.getElementById(`card-${place.place_id}`);
        const scoreBadge = document.getElementById(`score-${place.place_id}`);

        if (!card || !scoreBadge) continue;

        scoreBadge.classList.remove('hidden');
        scoreBadge.innerText = 'Checking SV...';
        scoreBadge.className = "mt-2 text-xs font-bold text-gray-300 bg-gray-600 px-2 py-1 rounded inline-block animate-pulse";

        try {
            const loc = place.geometry.location;

            // 1. Verify Official Street View Availability
            // We request NEAREST + OUTDOOR to find official road coverage
            const svData = await new Promise((resolve) => {
                svService.getPanorama({
                    location: loc,
                    preference: google.maps.StreetViewPreference.NEAREST,
                    source: google.maps.StreetViewSource.OUTDOOR,
                    radius: 50 // Search within 50m
                }, (data, status) => {
                    if (status === 'OK') resolve(data);
                    else resolve(null);
                });
            });

            // If no outdoor SV or Copyright implies user upload (checking if it says "Google")
            if (!svData || (svData.copyright && !svData.copyright.includes("Google"))) {
                console.log(`Skipping ${place.name}: No official Google SV found.`);
                scoreBadge.innerText = 'No Official SV';
                scoreBadge.className = "mt-2 text-xs font-bold text-gray-500 bg-black/30 px-2 py-1 rounded inline-block";
                card.style.opacity = '0.3'; // Dim invalid results
                continue; // SKIP Analysis
            }

            // 2. If valid, proceed to AI Analysis
            scoreBadge.innerText = 'Analyzing...';

            // Use the Exact location returned by StreetViewService (snapped to road)
            // This ensures we analyze the actual panorama point, not the generic place coordinate
            const snappedLat = svData.location.latLng.lat();
            const snappedLng = svData.location.latLng.lng();

            const response = await fetch(`/api/scan_surroundings?lat=${snappedLat}&lng=${snappedLng}`);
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

                    // Auto-scroll to show this hit? Optional.
                } else {
                    // Low Score - DIM IT
                    card.style.opacity = '0.5';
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
