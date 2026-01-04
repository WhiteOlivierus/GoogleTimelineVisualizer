import L from "leaflet";
import { type ReactNode, useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { snapdom } from "@zumer/snapdom";

const MAP_PADDING = 60;
const SNAPSHOT_SCALE = 2;

type LatLng = [number, number];

interface AppConfig {
	radius: number;
	opacity: number;
	mapDark: number;
}

interface ControlProps {
	label: string;
	val: number;
	min: number;
	max: number;
	set: (v: number) => void;
}

interface SidebarProps {
	status: string;
	cfg: AppConfig;
	points: LatLng[];
	onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
	onSetCfg: React.Dispatch<React.SetStateAction<AppConfig>>;
	onDownload: () => Promise<void>;
}

const extractPointsFromTimeline = (data: any): LatLng[] => {
	const pts: LatLng[] = [];
	const segments = data.semanticSegments || [];

	for (const segment of segments) {
		const path = segment.timelinePath || [];
		for (const entry of path) {
			const pointStr = entry.point;
			if (typeof pointStr === "string") {
				const parts = pointStr.split(",");
				const lat = Number.parseFloat(parts[0]);
				const lng = Number.parseFloat(parts[1]);

				if (!(Number.isNaN(lat) || Number.isNaN(lng))) {
					pts.push([lat, lng]);
				}
			}
		}
	}
	return pts;
};

const loadTimelineFile = (
	file: File,
	onDone: (pts: LatLng[]) => void,
	onProgress: (msg: string) => void,
): void => {
	const reader = new FileReader();
	reader.onload = (e) => {
		try {
			onProgress("Parsing JSON...");
			const json = JSON.parse(e.target?.result as string);
			onProgress("Extracting points...");
			onDone(extractPointsFromTimeline(json));
		} catch {
			onProgress("Error: Invalid JSON.");
		}
	};
	reader.onerror = () => onProgress("Error reading file.");
	reader.readAsText(file);
};

const MapController = ({
	points,
	padding,
}: {
	points: LatLng[];
	padding: number;
}): null => {
	const map = useMap();
	useEffect(() => {
		if (points.length > 0) {
			const bounds = L.latLngBounds(points);
			map.fitBounds(bounds, { padding: [padding, padding] });
		}
	}, [points, map, padding]);
	return null;
};

const Control = ({ label, val, min, max, set }: ControlProps): ReactNode => {
	const id = `input-${label.toLowerCase()}`;
	return (
		<div
			style={{ marginBottom: "15px", display: "flex", flexDirection: "column" }}
		>
			<label htmlFor={id} style={{ fontSize: "12px", marginBottom: "5px" }}>
				{label}: {val.toString()}
			</label>
			<input
				id={id}
				type="range"
				min={min}
				max={max}
				step={0.1}
				value={val}
				onChange={(e): void => set(Number.parseFloat(e.target.value))}
			/>
		</div>
	);
};

const UiSidebar = ({
	status,
	cfg,
	points,
	onFileChange,
	onSetCfg,
	onDownload,
}: SidebarProps): ReactNode => {
	const map = useMap();
	const handleRecenter = () => {
		if (points.length > 0) {
			map.fitBounds(L.latLngBounds(points), {
				padding: [MAP_PADDING, MAP_PADDING],
			});
		}
	};

	return (
		<div className="ui-nav" style={sidebarStyle}>
			<h3 style={{ marginTop: 0 }}>Visualizer</h3>
			<p style={{ fontSize: "11px", color: "#888", marginBottom: "15px" }}>
				{status}
			</p>
			<input
				type="file"
				accept=".json"
				onChange={onFileChange}
				style={{ marginBottom: "20px", fontSize: "11px", width: "100%" }}
			/>

			<button
				type="button"
				onClick={handleRecenter}
				disabled={points.length === 0}
				style={{ ...buttonStyle, background: "#333", marginBottom: "15px" }}
			>
				Recenter Map
			</button>

			<Control
				label="Size"
				val={cfg.radius}
				min={0.5}
				max={10}
				set={(v) => onSetCfg((p) => ({ ...p, radius: v }))}
			/>
			<Control
				label="Opacity"
				val={cfg.opacity}
				min={0.1}
				max={1}
				set={(v) => onSetCfg((p) => ({ ...p, opacity: v }))}
			/>
			<Control
				label="Dim"
				val={cfg.mapDark}
				min={0}
				max={1}
				set={(v) => onSetCfg((p) => ({ ...p, mapDark: v }))}
			/>

			<button
				type="button"
				onClick={onDownload}
				style={{ ...buttonStyle, marginTop: "10px" }}
			>
				Export PNG
			</button>
		</div>
	);
};

function LocationHistoryApp(): ReactNode {
	const [points, setPoints] = useState<LatLng[]>([]);
	const [status, setStatus] = useState("Upload Semantic Segments JSON");
	const [cfg, setCfg] = useState<AppConfig>({
		radius: 2.5,
		opacity: 0.7,
		mapDark: 1,
	});

	const handleFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
		const file = e.target.files?.[0];
		if (file) {
			setStatus(`Loading ${file.name}...`);
			loadTimelineFile(
				file,
				(res) => {
					setPoints(res);
					setStatus(`Loaded ${res.length.toLocaleString()} points`);
				},
				setStatus,
			);
		}
	};

	const download = async (): Promise<void> => {
		const el = document.querySelector(".leaflet-container") as HTMLElement;
		if (!el) return;
		setStatus("Rendering PNG...");
		await snapdom.download(el, {
			filename: "map",
			scale: SNAPSHOT_SCALE,
			exclude: [".ui-nav"],
			backgroundColor: "#111",
		});
		setStatus("Download Complete");
	};

	return (
		<div
			style={{
				height: "100vh",
				width: "100%",
				position: "relative",
				background: "#000",
			}}
		>
			<div style={{ height: "100%", width: "100%", opacity: cfg.mapDark }}>
				<MapContainer
					center={[0, 0]}
					zoom={2}
					preferCanvas={true}
					style={{ height: "100%" }}
				>
					<TileLayer
						url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
						crossOrigin="anonymous"
					/>
					<MapController points={points} padding={MAP_PADDING} />
					{points.map((p, i) => (
						<CircleMarker
							key={`pt-${p[0]}-${p[1]}-${i}`}
							center={p}
							radius={cfg.radius}
							pathOptions={{
								fillColor: "#007aff",
								color: "#fff",
								weight: 0.5,
								fillOpacity: cfg.opacity,
								opacity: cfg.opacity,
							}}
						/>
					))}
					<UiSidebar
						status={status}
						cfg={cfg}
						points={points}
						onFileChange={handleFile}
						onSetCfg={setCfg}
						onDownload={download}
					/>
				</MapContainer>
			</div>
		</div>
	);
}

const sidebarStyle: React.CSSProperties = {
	position: "absolute",
	top: 20,
	right: 20,
	zIndex: 1000,
	background: "#1a1a1a",
	color: "#fff",
	padding: 20,
	borderRadius: 8,
	width: 260,
	boxShadow: "0 4px 15px rgba(0,0,0,0.5)",
};

const buttonStyle: React.CSSProperties = {
	width: "100%",
	padding: "10px",
	background: "#007aff",
	color: "#fff",
	border: "none",
	borderRadius: 4,
	cursor: "pointer",
	fontWeight: "bold",
};

export { LocationHistoryApp };
