import { useMemo } from "react";
import { GeoJSON, MapContainer, TileLayer } from "react-leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { PathOptions } from "leaflet";

import type { Parcel } from "./types";

interface ParcelMapProps {
  parcels: Parcel[];
}

function styleParcel(feature?: Feature<Geometry, Record<string, unknown>>): PathOptions {
  const status = feature?.properties.acquisition_status;
  const color = status === "acquired" ? "#15803d"
    : status === "disputed" ? "#b91c1c"
    : status === "compensation_pending" ? "#c27a12"
    : "#2563a6";
  return { color, weight: 2, fillColor: color, fillOpacity: 0.28 };
}

export function ParcelMap({ parcels }: ParcelMapProps) {
  const collection = useMemo<FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: parcels.flatMap((parcel): Feature<Geometry, Record<string, unknown>>[] => parcel.geometry
      ? [{
          type: "Feature",
          geometry: parcel.geometry,
          properties: {
            parcel_id: parcel.id,
            survey_number: parcel.survey_number,
            acquisition_status: parcel.acquisition_status,
            legal_dispute: parcel.legal_dispute,
          },
        }]
      : []),
  }), [parcels]);

  return (
    <MapContainer className="parcel-map" center={[22.9734, 78.6569]} zoom={4} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {collection.features.length > 0 && (
        <GeoJSON
          data={collection}
          style={feature => styleParcel(feature as Feature<Geometry, Record<string, unknown>>)}
          onEachFeature={(feature, layer) => {
            const properties = feature.properties;
            const popup = document.createElement("div");
            const survey = document.createElement("div");
            const status = document.createElement("div");
            const surveyLabel = document.createElement("strong");
            const statusLabel = document.createElement("strong");
            surveyLabel.textContent = "Survey: ";
            statusLabel.textContent = "Status: ";
            survey.append(surveyLabel, document.createTextNode(String(properties?.survey_number ?? "—")));
            status.append(statusLabel, document.createTextNode(String(properties?.acquisition_status ?? "—")));
            popup.append(survey, status);
            layer.bindPopup(popup);
          }}
        />
      )}
    </MapContainer>
  );
}
