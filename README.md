# Interactive Geospatial Territory Management Tool

A Next.js application for visualizing and managing geographic territories using interactive maps with both square grid (Turf.js) and hexagonal grid (H3) systems. Perfect for field service management, territory assignment, contact mapping, and area-based planning.

## 🌟 Features

### Dual Grid Systems
- **50m Square Grid** (`/`) - Precise 50m × 50m squares using Turf.js for exact rectangular territory divisions
- **H3 Hexagonal Grid** (`/h3`) - Dynamic hexagonal tiles with zoom-adaptive resolution for efficient area coverage

### Core Functionality
- **Interactive Map**: Click-to-place markers on map tiles with MapLibre GL
- **Smart Territory Selection**: Tiles automatically highlight when markers are placed
- **Contact Management**: Assign territories/markers to contacts with full CRUD support
- **Bulk Operations**: Assign all markers to a contact at once
- **AI Area Search**: Quick-search major UK cities (London, Manchester, Birmingham)
- **Customizable Icons**: 6 marker styles (Pin, Home, Star, Circle, Building, Flag)
- **Persistent Storage**: LocalStorage-based state preservation
- **Responsive Design**: Mobile-optimized with device-aware performance limits

### Technical Highlights
- **Performance Optimized**: Dynamic cell count limiting (5k mobile, 15k desktop)
- **Viewport-Aware**: Grid regenerates on zoom/pan with debouncing
- **H3 Smart Resolution**: Automatically adjusts hexagon size by zoom level (resolutions 8-13)
- **GeoJSON Integration**: Full support for polygon operations and spatial queries

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- npm, yarn, pnpm, or bun

### Installation

```bash
# Clone the repository
git clone https://github.com/AbdulRehmanMehar/Interactive-Territory-Mapping.git
cd Interactive-Territory-Mapping

# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

Open [http://localhost:3000](http://localhost:3000) to view the square grid version, or [http://localhost:3000/h3](http://localhost:3000/h3) for the H3 hexagonal version.

## 📂 Project Structure

```
visualcare/
├── app/
│   ├── page.jsx              # Square grid (Turf.js) implementation
│   ├── h3/
│   │   └── page.jsx          # H3 hexagonal grid implementation
│   ├── api/
│   │   └── contacts/
│   │       └── route.ts      # Contact query API (cell-based filtering)
│   ├── layout.tsx            # Root layout with Geist fonts
│   └── globals.css           # Global styles
├── public/                   # Static assets
├── next.config.ts            # Next.js configuration
├── tailwind.config.ts        # Tailwind CSS configuration
└── package.json              # Dependencies and scripts
```

## 🛠️ Technology Stack

### Core Framework
- **Next.js 15.5.6** - React framework with App Router
- **React 19.1.0** - UI library
- **TypeScript 5** - Type safety

### Mapping & Geospatial
- **MapLibre GL 5.9.0** - Interactive vector maps
- **Turf.js 7.2.0** - Geospatial analysis (square grids, polygons)
- **H3-js 4.3.0** - Uber's hexagonal hierarchical geospatial indexing

### Styling
- **Tailwind CSS 4** - Utility-first CSS framework
- **Geist Font** - Modern font family by Vercel

## 🎯 Use Cases

- **Field Service Management**: Assign service territories to field agents
- **Sales Territory Planning**: Divide regions for sales teams
- **Delivery Route Optimization**: Map delivery zones to drivers
- **Contact Location Tracking**: Visualize customer/contact distribution
- **Urban Planning**: Analyze area-based demographics or services
- **Emergency Response**: Assign response zones to teams

## 🔧 API Endpoints

### GET `/api/contacts`
Query contacts by assigned grid cells.

**Query Parameters:**
- `cell_id` - Single cell identifier
- `cell_id[]` - Multiple cell identifiers (array)

**Response:**
```json
{
  "query": ["sq_-0.128_51.506_50m"],
  "count": 2,
  "contacts": [
    {
      "id": 1,
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "assignedCells": ["sq_-0.128_51.506_50m"]
    }
  ]
}
```

## 🎨 Grid Systems Comparison

| Feature | Square Grid (Turf.js) | Hexagonal Grid (H3) |
|---------|----------------------|---------------------|
| **Cell Shape** | Perfect rectangles | Hexagons |
| **Size** | Fixed 50m × 50m | Dynamic (44 m² to 737 km²) |
| **Resolution** | Fixed | Adaptive (zoom-based) |
| **Use Case** | Precise boundaries | Natural area coverage |
| **Performance** | Good | Excellent (hierarchical) |
| **Coverage** | UK & Ireland | UK & Ireland |

## 🎮 How to Use

1. **Place Markers**: Click anywhere on the map to create location markers
2. **Select Icons**: Choose from 6 marker styles in the control panel
3. **Assign Contacts**: 
   - Individual: Select contact from marker dropdown
   - Bulk: Use "Quick Assign All Markers" panel
4. **Search Areas**: Type city names (London, Manchester, Birmingham) for AI-assisted placement
5. **Manage Tiles**: Selected tiles highlight in green automatically
6. **Remove Markers**: Click any marker to delete it

## 📱 Mobile Optimization

- Reduced cell count limits (5,000 vs 15,000)
- Touch-friendly marker sizing
- Responsive panel layouts
- Optimized rendering for smaller viewports

## 🔮 Future Enhancements

- Database integration (replace localStorage)
- Real-time collaboration
- Advanced filtering/search
- Export to GeoJSON/KML
- Route planning integration
- Analytics dashboard
- Custom polygon drawing
- Multi-user permissions

## 📄 License

Private project - All rights reserved

## 🤝 Contributing

This is a proof-of-concept project. For inquiries, please contact the repository owner.

## 🐛 Known Issues

- AI Search limited to 3 hardcoded UK cities (demo purposes)
- Grid may disappear at extreme zoom levels (performance limit)
- Contact data persists in localStorage only

## 📞 Support

For questions or support, please open an issue in the repository.

---

**Built with ❤️ using Next.js, MapLibre GL, Turf.js, and H3**
