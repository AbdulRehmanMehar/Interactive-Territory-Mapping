"use client"
import { useEffect, useRef, useState, useCallback } from "react"
import maplibregl from "maplibre-gl"
import * as h3 from "h3-js"

const mockContacts = [
  { id: 1, name: "John Smith", email: "john@example.com", phone: "07123456789", assignedTiles: [] },
  { id: 2, name: "Sarah Jones", email: "sarah@example.com", phone: "07987654321", assignedTiles: [] },
  { id: 3, name: "Michael Brown", email: "michael@example.com", phone: "07456789123", assignedTiles: [] },
  { id: 4, name: "Emma Wilson", email: "emma@example.com", phone: "07789123456", assignedTiles: [] },
]

// Marker shape: { id: string, lng: number, lat: number, assignedContactId: number | null, createdAt: number }

function UKIrelandGridMap() {
  const mapRef = useRef(null)
  const containerRef = useRef(null)
  const markersRef = useRef(new Map())
  const tooltipRef = useRef(null)
  const [isReady, setIsReady] = useState(false)
  const [contacts, setContacts] = useState(mockContacts)
  const [selectedContact, setSelectedContact] = useState(null)
  const [showContactPanel, setShowContactPanel] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [markers, setMarkers] = useState([])
  const [hoveredMarkerId, setHoveredMarkerId] = useState(null)
  const [selectedIcon, setSelectedIcon] = useState("pin")

  const ukIrelandBounds = [
    [-11.0, 49.5],
    [2.0, 61.0],
  ]

  const defaultCenter = [-0.1276, 51.5072]
  const defaultZoom = 15

  // Icon definitions
  const markerIcons = {
    pin: {
      name: "Location Pin",
      svg: (fillColor, strokeColor) => 
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="1.5"><path d="M12 0C7.03 0 3 4.03 3 9c0 5.25 9 18 9 18s9-12.75 9-18c0-4.97-4.03-9-9-9zm0 13c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z" fill="${fillColor}" stroke="${strokeColor}"/></svg>`,
      anchor: 'center'
    },
    home: {
      name: "Home",
      svg: (fillColor, strokeColor) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="1.5"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>`,
      anchor: 'center'
    },
    star: {
      name: "Star",
      svg: (fillColor, strokeColor) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="1.5"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
      anchor: 'center'
    },
    circle: {
      name: "Circle",
      svg: (fillColor, strokeColor) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg>`,
      anchor: 'center'
    },
    building: {
      name: "Building",
      svg: (fillColor, strokeColor) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="1.5"><path d="M4 21V7l8-4 8 4v14H4zm4-10h2v2H8v-2zm0 4h2v2H8v-2zm4-4h2v2h-2v-2zm0 4h2v2h-2v-2z"/></svg>`,
      anchor: 'center'
    },
    flag: {
      name: "Flag",
      svg: (fillColor, strokeColor) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" strokeWidth="1.5"><path d="M5 21V4h10l1 2h5v10h-6l-1-2H7v7H5z"/></svg>`,
      anchor: 'center'
    }
  }

  useEffect(() => {
    const savedMarkers = localStorage.getItem("mapMarkers")
    const savedContacts = localStorage.getItem("mapContacts")
    const savedIcon = localStorage.getItem("selectedIcon")

    if (savedMarkers) {
      try {
        setMarkers(JSON.parse(savedMarkers))
      } catch (e) {
        console.error("[v0] Failed to load markers from localStorage", e)
      }
    }

    if (savedContacts) {
      try {
        setContacts(JSON.parse(savedContacts))
      } catch (e) {
        console.error("[v0] Failed to load contacts from localStorage", e)
      }
    }

    if (savedIcon && markerIcons[savedIcon]) {
      setSelectedIcon(savedIcon)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem("mapMarkers", JSON.stringify(markers))
  }, [markers])

  useEffect(() => {
    localStorage.setItem("mapContacts", JSON.stringify(contacts))
  }, [contacts])

  useEffect(() => {
    localStorage.setItem("selectedIcon", selectedIcon)
  }, [selectedIcon])

  const debounce = (fn, ms = 200) => {
    let t
    return (...args) => {
      clearTimeout(t)
      t = setTimeout(() => fn(...args), ms)
    }
  }

  // Dynamic H3 resolution based on zoom level for optimal performance and detail
  const getOptimalH3Resolution = (zoomLevel) => {
    // Map zoom levels to appropriate H3 resolutions
    // Higher zoom = more detail = higher H3 resolution
    if (zoomLevel >= 18) return 13  // ~44 m²   - Building level detail
    if (zoomLevel >= 16) return 12  // ~307 m²  - Property level detail  
    if (zoomLevel >= 14) return 11  // ~2,150 m² - Block level detail (≈50m×50m)
    if (zoomLevel >= 12) return 10  // ~15,048 m² - Neighborhood level
    if (zoomLevel >= 10) return 9   // ~105,333 m² - District level
    return 8 // ~737,328 m² - City level
  }
  
  const makeCellId = (h3Index) => {
    return `h3_${h3Index}`
  }

  const updateHighlightedTiles = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    const currentZoom = map.getZoom()
    const currentResolution = getOptimalH3Resolution(currentZoom)
    
    const highlightedTiles = []
    const gridSource = map.getSource("grid")
    if (gridSource && gridSource._data) {
      const gridData = gridSource._data
      markers.forEach((markerData) => {
        // Get the H3 index for this marker's location at current resolution
        const h3Index = h3.latLngToCell(markerData.lat, markerData.lng, currentResolution)
        
        // Find the matching hexagon feature
        const matchingTile = gridData.features.find((feature) => {
          return feature.properties?.h3Index === h3Index
        })
        
        if (matchingTile) {
          highlightedTiles.push(matchingTile)
        }
      })
    }

    // Update the highlighted-tiles source
    if (map.getSource("highlighted-tiles")) {
      map.getSource("highlighted-tiles").setData({
        type: "FeatureCollection",
        features: highlightedTiles,
      })
    }
  }, [markers])

  const buildGridForViewport = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    const currentZoom = map.getZoom()
    const resolution = getOptimalH3Resolution(currentZoom)
    
    const b = map.getBounds()
    const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]

    // Calculate viewport dimensions for performance estimation
    const approxMetersX = h3.greatCircleDistance([bbox[1], bbox[0]], [bbox[1], bbox[2]], h3.UNITS.km) * 1000
    const approxMetersY = h3.greatCircleDistance([bbox[1], bbox[0]], [bbox[3], bbox[0]], h3.UNITS.km) * 1000
    
    // Device-aware cell count limits
    const isMobile = window.innerWidth < 768
    const maxCells = isMobile ? 5000 : 15000 // Lower limit for mobile devices
    
    // Estimate number of hexagons at current resolution
    const avgHexSize = h3.getHexagonAreaAvg(resolution, h3.UNITS.m2)
    const viewportArea = approxMetersX * approxMetersY
    const estCells = Math.ceil(viewportArea / avgHexSize)

    console.log(`Zoom: ${currentZoom.toFixed(1)}, Resolution: ${resolution}, Est. cells: ${estCells}, Mobile: ${isMobile}`)

    if (estCells > maxCells) {
      console.log(`Too many cells (${estCells} > ${maxCells}), clearing grid`)
      if (map.getSource("grid")) {
        map.getSource("grid").setData({ type: "FeatureCollection", features: [] })
      }
      return
    }

    // Get H3 hexagons for the viewport using polygon-to-cells
    const viewportPolygon = [
      [bbox[1], bbox[0]], // SW
      [bbox[3], bbox[0]], // NW
      [bbox[3], bbox[2]], // NE
      [bbox[1], bbox[2]], // SE
      [bbox[1], bbox[0]]  // Close polygon
    ]

    try {
      const h3Indexes = h3.polygonToCells(viewportPolygon, resolution)
      
      console.log(`Generated ${h3Indexes.length} hexagons at resolution ${resolution}`)
      
      // Convert H3 indexes to GeoJSON features
      const features = h3Indexes.map((h3Index) => {
        const boundary = h3.cellToBoundary(h3Index, true) // GeoJSON format [lng, lat]
        
        return {
          type: "Feature",
          properties: {
            h3Index,
            cell_id: makeCellId(h3Index),
            hasContacts: false,
            resolution: resolution
          },
          geometry: {
            type: "Polygon",
            coordinates: [boundary]
          }
        }
      })

      const grid = {
        type: "FeatureCollection",
        features
      }

      // Update or create the grid source
      if (map.getSource("grid")) {
        map.getSource("grid").setData(grid)
      } else {
        map.addSource("grid", { type: "geojson", data: grid })

        if (!map.getLayer("grid-fill")) {
          map.addLayer({
            id: "grid-fill",
            type: "fill",
            source: "grid",
            paint: {
              "fill-color": "transparent",
              "fill-opacity": 0,
            },
          })
        }

        if (!map.getLayer("grid-line")) {
          map.addLayer({
            id: "grid-line",
            type: "line",
            source: "grid",
            paint: {
              "line-color": "transparent",
              "line-width": 0,
              "line-opacity": 0,
            },
          })
        }

        // Add highlighted tiles layer
        if (!map.getSource("highlighted-tiles")) {
          map.addSource("highlighted-tiles", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          })
        }

        if (!map.getLayer("highlighted-tiles-fill")) {
          map.addLayer({
            id: "highlighted-tiles-fill",
            type: "fill",
            source: "highlighted-tiles",
            paint: {
              "fill-color": "#10b981",
              "fill-opacity": 0.3,
            },
          })
        }

        if (!map.getLayer("highlighted-tiles-outline")) {
          map.addLayer({
            id: "highlighted-tiles-outline",
            type: "line",
            source: "highlighted-tiles",
            paint: {
              "line-color": "#10b981",
              "line-width": 2,
            },
          })
        }
      }
    } catch (error) {
      console.error("Error generating H3 grid:", error)
      // Fallback to empty grid on error
      if (map.getSource("grid")) {
        map.getSource("grid").setData({ type: "FeatureCollection", features: [] })
      }
    }
  }, [])

  const renderMarkers = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current.clear()

    // Update highlighted tiles based on markers
    updateHighlightedTiles()

    markers.forEach((markerData) => {
      const el = document.createElement("div")
      el.className = "marker"
      el.style.width = "32px"
      el.style.height = selectedIcon === 'pin' ? "40px" : "32px"
      
      // Different appearance for assigned vs unassigned markers
      const isAssigned = markerData.assignedContactId !== null
      const fillColor = isAssigned ? "%23dc2626" : "%23ef4444" // Darker red for assigned, lighter for unassigned
      const strokeColor = isAssigned ? "%23991b1b" : "%23dc2626" // Even darker border
      
      // Get selected icon SVG
      const iconData = markerIcons[selectedIcon] || markerIcons.pin
      const markerSvg = iconData.svg(fillColor, strokeColor)
      
      el.style.backgroundImage = `url('data:image/svg+xml;utf8,${markerSvg}')`
      el.style.backgroundSize = "contain"
      el.style.backgroundRepeat = "no-repeat"
      el.style.backgroundPosition = "center"
      el.style.cursor = "pointer"
      el.style.transition = "filter 0.2s ease"
      el.style.filter = hoveredMarkerId === markerData.id ? "drop-shadow(0 0 8px rgba(239, 68, 68, 0.8))" : "none"

      const marker = new maplibregl.Marker({ element: el, anchor: iconData.anchor }).setLngLat([markerData.lng, markerData.lat]).addTo(map)

      el.addEventListener("click", (e) => {
        e.stopPropagation()
        setMarkers((prev) => prev.filter((m) => m.id !== markerData.id))
      })

      el.addEventListener("mouseenter", () => {
        setHoveredMarkerId(markerData.id)
        const assignedContact = contacts.find((c) => c.id === markerData.assignedContactId)

        const tooltip = document.createElement("div")
        tooltip.style.position = "fixed"
        tooltip.style.background = "white"
        tooltip.style.padding = "10px 14px"
        tooltip.style.borderRadius = "6px"
        tooltip.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)"
        tooltip.style.fontSize = "13px"
        tooltip.style.zIndex = "10000"
        tooltip.style.pointerEvents = "none"
        tooltip.style.whiteSpace = "nowrap"
        tooltip.style.border = "1px solid #e5e7eb"
        
        if (assignedContact) {
          tooltip.innerHTML = `
            <div style="font-weight: 600; margin-bottom: 4px; color: #1f2937;">${assignedContact.name}</div>
            <div style="color: #6b7280; font-size: 12px;">${assignedContact.email}</div>
            <div style="color: #6b7280; font-size: 12px;">${assignedContact.phone}</div>
          `
        } else {
          tooltip.innerHTML = `
            <div style="font-weight: 600; color: #6b7280;">Unassigned</div>
            <div style="color: #9ca3af; font-size: 12px;">Click to assign to a contact</div>
          `
        }

        document.body.appendChild(tooltip)
        tooltipRef.current = tooltip

        const updateTooltipPosition = () => {
          const rect = el.getBoundingClientRect()
          tooltip.style.left = rect.left + rect.width / 2 - tooltip.offsetWidth / 2 + "px"
          tooltip.style.top = rect.top - tooltip.offsetHeight - 12 + "px"
        }

        updateTooltipPosition()
        const moveListener = () => updateTooltipPosition()
        window.addEventListener("mousemove", moveListener)

        el.addEventListener(
          "mouseleave",
          () => {
            window.removeEventListener("mousemove", moveListener)
          },
          { once: true },
        )
      })

      el.addEventListener("mouseleave", () => {
        setHoveredMarkerId(null)
        if (tooltipRef.current) {
          tooltipRef.current.remove()
          tooltipRef.current = null
        }
      })

      markersRef.current.set(markerData.id, marker)
    })
  }, [markers, hoveredMarkerId, contacts, selectedIcon])

  useEffect(() => {
    renderMarkers()
  }, [renderMarkers])

  const handleAreaSearch = () => {
    if (!searchQuery.trim()) return

    const query = searchQuery.toLowerCase()
    let searchCenter = null

    if (query.includes("london")) {
      searchCenter = [-0.1276, 51.5072]
    } else if (query.includes("manchester")) {
      searchCenter = [-2.2474, 53.4807]
    } else if (query.includes("birmingham")) {
      searchCenter = [-1.9037, 52.4807]
    } else {
      alert('Try searching for "London", "Manchester", or "Birmingham" in this demo')
      return
    }

    // Create 3 markers around the search area
    const newMarkers = []
    for (let i = 0; i < 3; i++) {
      const markerId = `marker_${Date.now()}_${Math.random()}`
      newMarkers.push({
        id: markerId,
        lng: searchCenter[0] + (i * 0.0005),
        lat: searchCenter[1],
        assignedContactId: null,
        createdAt: Date.now(),
      })
    }

    setMarkers((prev) => [...prev, ...newMarkers])
    
    // Pan to the search location
    if (mapRef.current) {
      mapRef.current.flyTo({ center: searchCenter, zoom: 16 })
    }

    alert(`AI found and added ${newMarkers.length} markers for: ${searchQuery}`)
  }

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
      center: defaultCenter,
      zoom: defaultZoom,
      maxBounds: ukIrelandBounds,
      attributionControl: true,
      maxZoom: 20,
    })

    mapRef.current = map

    map.on("load", () => {
      setIsReady(true)
      buildGridForViewport()
    })

    const rebuild = debounce(() => {
      buildGridForViewport()
    }, 150)
    map.on("moveend", rebuild)
    map.on("zoomend", rebuild)

    map.on("click", (e) => {
      // Check if clicking on grid
      if (map.getLayer("grid-fill")) {
        const features = map.queryRenderedFeatures(e.point, { layers: ["grid-fill"] })
        if (features?.length) {
          const cell = features[0]
          const h3Index = cell.properties?.h3Index
          const resolution = cell.properties?.resolution
          if (h3Index) {
            // Get the center of the H3 hexagon
            const [lat, lng] = h3.cellToLatLng(h3Index)
            
            console.log(`Clicked hexagon at resolution ${resolution}: ${h3Index}`)
            
            // Create a marker at the exact hexagon center
            const markerId = `marker_${Date.now()}_${Math.random()}`
            setMarkers((prev) => [
              ...prev,
              {
                id: markerId,
                lng,
                lat,
                assignedContactId: null,
                createdAt: Date.now(),
              },
            ])
            return
          }
        }
      }

      // If not clicking on grid, add marker at clicked location
      const { lng, lat } = e.lngLat
      const markerId = `marker_${Date.now()}_${Math.random()}`

      setMarkers((prev) => [
        ...prev,
        {
          id: markerId,
          lng,
          lat,
          assignedContactId: null,
          createdAt: Date.now(),
        },
      ])
    })

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [buildGridForViewport])

  const assignMarkerToContact = (markerId, contactId) => {
    setMarkers((prev) => prev.map((m) => (m.id === markerId ? { ...m, assignedContactId: contactId } : m)))
  }

  const assignAllMarkersToContact = (contactId) => {
    setMarkers((prev) => prev.map((m) => ({ ...m, assignedContactId: contactId })))
  }

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ flex: 1, position: "relative" }}>
        <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

        <div
          style={{
            position: "absolute",
            top: 20,
            left: 20,
            background: "white",
            padding: 16,
            borderRadius: 8,
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            minWidth: 300,
          }}
        >
          <h3 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 600 }}>UK & Ireland - H3 Hexagonal Grid Tool</h3>
          <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 12 }}>
            Dynamic hexagon size: zoom in for more detail, zoom out for overview
          </div>

          <div style={{ marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Search area (e.g., 'London', 'Manchester')"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "100%",
                padding: 8,
                border: "1px solid #d1d5db",
                borderRadius: 4,
                fontSize: 14,
              }}
              onKeyPress={(e) => e.key === "Enter" && handleAreaSearch()}
            />
            <button
              onClick={handleAreaSearch}
              style={{
                marginTop: 6,
                padding: "6px 12px",
                background: "#3b82f6",
                color: "white",
                border: "none",
                borderRadius: 4,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              AI Search
            </button>
          </div>

          <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 8 }}>Selected Hexagons: {markers.length}</div>

          {/* <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 12 }}>Markers: {markers.length}</div> */}

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 500, color: "#374151", display: "block", marginBottom: 6 }}>
              Select Marker Icon:
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {Object.entries(markerIcons).map(([key, icon]) => (
                <button
                  key={key}
                  onClick={() => setSelectedIcon(key)}
                  style={{
                    padding: 8,
                    border: selectedIcon === key ? "2px solid #3b82f6" : "1px solid #d1d5db",
                    borderRadius: 6,
                    background: selectedIcon === key ? "#eff6ff" : "white",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                    transition: "all 0.2s ease",
                  }}
                  title={icon.name}
                >
                  <div 
                    style={{ 
                      width: 24, 
                      height: 24,
                      backgroundImage: `url('data:image/svg+xml;utf8,${icon.svg("%233b82f6", "%232563eb")}')`,
                      backgroundSize: "contain",
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "center"
                    }}
                  />
                  <span style={{ fontSize: 10, color: "#6b7280" }}>{icon.name}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => setShowContactPanel(!showContactPanel)}
            style={{
              padding: "8px 16px",
              background: "#10b981",
              color: "white",
              border: "none",
              borderRadius: 4,
              fontSize: 14,
              cursor: "pointer",
              width: "100%",
            }}
          >
            {showContactPanel ? "Hide" : "Show"} Contact Panel
          </button>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 20,
            left: 20,
            background: "white",
            padding: 12,
            borderRadius: 8,
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            fontSize: 12,
          }}
        >
          <div style={{ marginBottom: 4 }}>
            <span
              style={{
                display: "inline-block",
                width: 12,
                height: 12,
                background: "#10b981",
                opacity: 0.3,
                marginRight: 6,
              }}
            ></span>
            Selected Hexagons (size varies by zoom)
          </div>
          <div style={{ fontSize: 11, color: "#6b7280", marginTop: 8 }}>
            Click on map to add markers • Click marker to remove
          </div>
        </div>
      </div>

      {showContactPanel && (
        <div
          style={{
            width: 350,
            background: "#f9fafb",
            borderLeft: "1px solid #e5e7eb",
            padding: 20,
            overflowY: "auto",
          }}
        >
          <h3 style={{ margin: "0 0 16px 0", fontSize: 18, fontWeight: 600 }}>Contact Management</h3>

          {markers.length > 0 && (
            <div
              style={{
                background: "white",
                padding: 14,
                borderRadius: 6,
                marginBottom: 16,
                border: "2px solid #3b82f6",
                boxShadow: "0 2px 8px rgba(59, 130, 246, 0.1)",
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: "#1f2937" }}>
                Quick Assign All Markers
              </div>
              <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 10 }}>
                Assign all {markers.length} marker{markers.length !== 1 ? 's' : ''} to a contact
              </div>
              <select
                onChange={(e) => {
                  if (e.target.value) {
                    assignAllMarkersToContact(Number.parseInt(e.target.value))
                    e.target.value = "" // Reset selection
                  }
                }}
                style={{
                  width: "100%",
                  padding: 8,
                  border: "1px solid #d1d5db",
                  borderRadius: 4,
                  fontSize: 13,
                  cursor: "pointer",
                  background: "white",
                }}
              >
                <option value="">Select a contact...</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {markers.length > 0 && (
            <div
              style={{
                background: "white",
                padding: 12,
                borderRadius: 6,
                marginBottom: 16,
                border: "1px solid #e5e7eb",
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>Markers ({markers.length})</div>
              {markers.map((marker) => {
                const assignedContact = contacts.find((c) => c.id === marker.assignedContactId)
                return (
                  <div
                    key={marker.id}
                    style={{
                      background: "#f3f4f6",
                      padding: 8,
                      borderRadius: 4,
                      marginBottom: 6,
                      fontSize: 12,
                    }}
                  >
                    <div style={{ marginBottom: 4, color: "#6b7280" }}>
                      {marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}
                    </div>
                    <select
                      value={marker.assignedContactId || ""}
                      onChange={(e) =>
                        assignMarkerToContact(marker.id, e.target.value ? Number.parseInt(e.target.value) : null)
                      }
                      style={{
                        width: "100%",
                        padding: 4,
                        border: "1px solid #d1d5db",
                        borderRadius: 3,
                        fontSize: 11,
                      }}
                    >
                      <option value="">Unassigned</option>
                      {contacts.map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.name}
                        </option>
                      ))}
                    </select>
                    {assignedContact && (
                      <div style={{ marginTop: 4, fontSize: 11, color: "#059669", fontWeight: 500 }}>
                        ✓ Assigned to {assignedContact.name}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <h4 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 500 }}>Contacts ({contacts.length})</h4>

            {contacts.map((contact) => (
              <div
                key={contact.id}
                style={{
                  background: "white",
                  padding: 12,
                  borderRadius: 6,
                  marginBottom: 8,
                  border: "1px solid #e5e7eb",
                }}
              >
                <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 4 }}>{contact.name}</div>
                <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>{contact.email}</div>
                <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>{contact.phone}</div>
                <div style={{ fontSize: 12, marginBottom: 8 }}>
                  <strong>Assigned Markers:</strong> {markers.filter((m) => m.assignedContactId === contact.id).length}
                </div>
                {markers.length > 0 && (
                  <button
                    onClick={() => assignAllMarkersToContact(contact.id)}
                    style={{
                      width: "100%",
                      padding: "6px 12px",
                      background: "#3b82f6",
                      color: "white",
                      border: "none",
                      borderRadius: 4,
                      fontSize: 12,
                      cursor: "pointer",
                      fontWeight: 500,
                      transition: "background 0.2s ease",
                    }}
                    onMouseOver={(e) => e.target.style.background = "#2563eb"}
                    onMouseOut={(e) => e.target.style.background = "#3b82f6"}
                  >
                    Assign All {markers.length} Marker{markers.length !== 1 ? 's' : ''} to {contact.name.split(' ')[0]}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function Page() {
  return <UKIrelandGridMap />
}
