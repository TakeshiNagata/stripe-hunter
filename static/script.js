let map;
let service;
let markers = [];
let infoWindow;
let panorama;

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

    // Clear results list
    const resultsContainer = document.getElementById('results-container');
    resultsContainer.innerHTML = '';

    const request = {
        query: `${keyword} in Osaka`,
        fields: ['name', 'geometry', 'formatted_address', 'place_id'],
    };

    service.textSearch(request, (results, status) => {
        loading.classList.add('hidden');
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {

            // Adjust map bounds to show all results
            const bounds = new google.maps.LatLngBounds();

            results.forEach((place) => {
                createMarker(place);
                createResultCard(place);
                bounds.extend(place.geometry.location);
            });

            map.fitBounds(bounds);

        } else {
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
    card.className = 'bg-gray-700/50 hover:bg-gray-700 p-3 rounded mb-3 cursor-pointer transition-colors border border-gray-600 hover:border-yellow-400 group';

    // Use Street View Static API for thumbnail
    // Note: We need the API Key here, but it's not exposed in JS variable easily unless we pass it.
    // For now, we will use a generic map placeholder or try to construct the URL if the key was global.
    // Hack: We know the key is in the script tag src.
    // Let's just use a simple placeholder or no image to save quota/complexity if key is not available globally.
    // Actually, I can extract it from the script tag if I really want, or just pass it in window.

    // But let's just make it text-based for the list to be fast, and the interaction is "Click to see Street View".

    card.innerHTML = `
        <div class="flex justify-between items-start">
            <div>
                <h3 class="font-bold text-yellow-400 group-hover:text-yellow-300 text-sm">${place.name}</h3>
                <p class="text-xs text-gray-300 mt-1 truncate">${place.formatted_address}</p>
            </div>
            <span class="text-xs bg-black/30 px-1 rounded text-gray-400">ID: ${place.place_id.substring(0, 4)}...</span>
        </div>
    `;

    card.onclick = () => {
        map.panTo(place.geometry.location);
        map.setZoom(18); // Zoom in close to see features
        openStreetView(place.geometry.location);
    };

    container.appendChild(card);
}

function openStreetView(location) {
    const modal = document.getElementById('street-view-modal');
    modal.classList.remove('hidden');

    // Check for SV coverage logic is handled by the panorama object usually,
    // but here we just try to set position.
    panorama.setPosition(location);
    panorama.setVisible(true);
}

function closeStreetView() {
    document.getElementById('street-view-modal').classList.add('hidden');
    panorama.setVisible(false);
}

window.initMap = initMap;
window.handleCustomSearch = handleCustomSearch;
window.searchPattern = searchPattern;
window.closeStreetView = closeStreetView;
