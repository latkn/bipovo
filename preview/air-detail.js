// Hand-drawn 24px silhouettes for the playground.
(()=>{
 const ink="#281d36",white="#fff8e4",light="#ffdf9a",pink="#ff8597",red="#ee4851",aqua="#80dafa";
 const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
 function sprite(id,...layers){
   const body=layers.map(([color,d])=>path(color,d)).join("");
   airIcons[id].svg='<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><g stroke="'+ink+'" stroke-width="2">'+body+'</g>'+body+'</svg>';
 }
 sprite(33,["#e6922b","M6 11h2V9h2V6h1V2h4v2h1v5h5v2h1v3h-1v4h-1v3H9v-1H6z"],
 ["#ffcf47","M7 12h2V9h2V7h1V3h2v2h1v5h6v4h-1v3h-1v2H7z"],
 [white,"M12 3h2v2h-2zM15 10h5v1h-5z"],["#db7726","M15 13h6v1h-6zM15 16h5v1h-5z"],
 [ink,"M1 10h7v12H1z"],["#439dff","M2 11h5v10H2z"],[white,"M3 17h2v2H3z"]);
 // Bold silhouettes keep the short reactions legible in the chooser.
 sprite(0,["#278b7c","M7 2h10v2h3v3h2v10h-2v3h-3v2H7v-2H4v-3H2V7h2V4h3z"],
 ["#57d6a5","M7 2h10v2h3v3h1v8h-2v3h-3v2H7v-2H4v-3H2V7h2V4h3z"],
 [white,"M5 11h3v2h2v1h1v-2h2v-2h2V8h2V6h3v4h-2v2h-2v2h-2v2h-2v2H9v-2H7v-2H5z"]);
 sprite(2,[red,"M2 5h2V3h6v2h4V3h6v2h2v9h-3v2h-2v2h-3v3h-4v-3H7v-2H5v-2H2z"],
 [pink,"M3 6h2V4h4v2h2v2h2V6h2V4h4v2h1v5h-2v2h-3v2H8v-2H5v-2H3z"],
 [white,"M5 6h4v2H7v2H5z"]);
 sprite(4,["#6ca8ff","M5 5h2V3h10v2h2v2h2v5h-3v2h-3v2h-5v-5h4V9h2V7H9v3H4V6h1zM10 18h5v4h-5z"],
 [white,"M8 4h7v2H8zM6 6h2v2H6zM11 18h3v1h-3z"]);
 sprite(6,["#ffac34","M11 1h2v2h1v3h2v2h6v4h-2v2h-2v3h1v5h-4v-2h-2v-1h-2v1H9v2H5v-5h1v-3H4v-2H2V8h6V6h2V3h1z"],
 ["#ffe470","M11 4h2v3h2v3h5v1h-2v2h-2v5h-2v-2h-4v2H8v-5H6v-2H4v-1h5V7h2z"],
 [ink,"M9 10h2v4H9zM14 10h2v4h-2z"],[white,"M10 7h2v2h-2z"]);
 sprite(10,["#90b9cc","M9 15h6v6h-2v2h-2v-2H9z"],
 ["#ffb83d","M8 2h8v2h3v2h2v7h-3v2h-2v3H8v-3H6v-2H3V6h2V4h3z"],
 ["#ffec82","M8 3h8v2h2v2h1v5h-3v2H8v-2H5V7h1V5h2z"],
 [white,"M7 6h4v2H9v3H7zM10 18h4v1h-4z"]);
 // Cupped ear with two incoming sound waves.
 sprite(34,[light,"M11 3h7v2h3v3h1v5h-2v3h-3v4h-2v2h-4v-2H9v-4h3v-2h2v-3h-2v2H9V7h2z"],
 ["#c15a47","M12 6h6v2h1v4h-2v2h-2v-2h1V9h-3v2h-2V8h1z"],
 [white,"M12 4h5v1h-5zM11 17h2v2h-2z"],
 [aqua,"M2 5h2v2h1v2h1v4H5v2H4v2H2v-3h1V8H2zM7 9h1v4H7z"]);
 // Laughing tabby, with a bright muzzle and two tears.
 sprite(1,
 ["#df712d","M3 2h3v2h2v2h8V4h2V2h3v7h1v9h-2v2h-3v2H7v-2H4v-2H2V9h1z"],
 ["#ffcb51","M4 4h1v2h2v1h10V6h2V4h1v6h1v7h-3v2H6v-2H3v-7h1z"],
 [pink,"M4 5h1v1h1v2H4zM20 5h-1v1h-1v2h2z"],
 ["#ed8c32","M9 6h2v2H9zM13 6h2v2h-2z"],
 [ink,"M5 11h1V9h4v2h1v2H9v-2H7v2H5zM13 11h1V9h4v2h1v2h-2v-2h-2v2h-2z"],
 [white,"M5 14h14v4h-3v2H8v-2H5z"],
 [ink,"M7 14h10v3h-1v2H8v-2H7z"],
 [pink,"M9 17h6v2H9z"],
 [aqua,"M3 12h2v3H4v2H1v-3h2zM19 12h2v2h2v3h-3v-2h-1z"],
 [white,"M2 14h2v1H2zM20 14h2v1h-2z"]);
 // House slipper in profile, plush cuff and a recessed heel.
 sprite(25,[pink,"M2 14h1v-2h2v-2h6v1h2v2h2v2h6v-1h1v5H2Z"],
 ["#a53761","M3 17h18v2H3zM14 14h7v2h-7z"],[light,"M2 19h20v2H3v-1H2z"],
 [white,"M9 10V8h4v2h2v2h1v4h-3v-3h-2v-2H9zM4 13h3v1H4z"],
 ["#ffbcca","M4 15h6v1H4z"],[white,"M6 4h1v1h1v1H7v1H6V6H5V5h1z"]);
 sprite(27,["#bd6837","M16 2h4v3h-1v2h-1v2h-1v2h-1v2h-1v2h-4v-3h1v-2h1V8h1V6h1V4h1z"],
 [light,"M16 3h2v2h-1v2h-1v2h-1v2h-1V8h1V6h1z"],
 ["#a82141","M9 11h6v3h2v1h2v3h2v3H2v-3h2v-3h2v-1h3z"],
 [red,"M10 12h4v2h2v1h1v3H5v-2h2v-1h3zM3 19h17v1H3z"],
 [white,"M7 16h2v-1h2v1H9v1H7z"],[ink,"M4 18h15v1H4z"]);
 sprite(26,["#8888db","M2 4h3v1h3V4h9v1h3V4h2v3h-1v9h1v4h-3v-1h-3v1H8v-1H5v1H2v-4h1V8H2z"],
 ["#d0cbff","M3 5h2v2h3V6h8v1h3V6h2v2h-1v7h-2v2H6v-2H4V8H3z"],
 [white,"M5 8h3V7h8v1h2v2h1v4h-2v1H7v-1H5zM3 17h2v1H3zM19 17h2v1h-2z"],
 ["#9387d0","M5 8h2v1h1v1H6V9H5zM16 13h2v-1h1v2h-3z"],
 [aqua,"M9 8h6v1h-2v2h-2v1h4v1H9v-2h2v-1h2V9H9z"]);
 // Two upright palms, cuffs and the contact rays between the fingertips.
 sprite(15,["#dd7842","M5 19v-4L2 10V7h2v2h1V6h2V5h2v2h2v4h2v6h-2v3z"],
 [light,"M6 17v-3H5v-2H4V9h2V7h2v2h2v4h2v3h-2v2z"],
 ["#ffb44f","M10 15h2v-5h2V7h2V5h2v2h2v2h2v5h-2v3h-2v3h-7z"],
 [light,"M11 14h2v-3h2V8h2V7h1v3h2v3h-2v3h-2v2h-4z"],
 [white,"M14 9h1v3h-1zM16 7h1v3h-1zM5 8h1v2H5z"],
 [aqua,"M3 17h6v4H3zM12 18h6v4h-6z"],
 ["#ffda48","M11 1h2v4h-2zM5 2h2v1h1v2H6V4H5zM17 2h2v2h-1v1h-2V3h1z"]);
 sprite(21,[light,"M6 4h2v6h1V2h3v8h1V3h3v8h1V6h3v10h-2v3h-2v2H8v-2H6v-2H4v-3H2v-4h2v1h2z"],
 ["#e99056","M6 12h2v2h2v2H8v-1H6zM17 13h2v3h-2v2h-2v1h-3v-2h3v-2h2z"],[aqua,"M7 19h10v3H7z"],[white,"M2 4h1V2h2v2H4v2H2zM21 10h2v4h-2z"]);
 const face="M5 6h14v2h2v11h-2v2H5v-2H3V8h2z";
 const steam="M2 10H1V7h2V5H2V3h3v3H4v2h2v2zM18 10V7h2V5h-1V2h3v4h1v3h-2v1z";
 sprite(17,[red,face],["#ff9361","M5 7h14v3H5z"],[white,steam],
 [ink,"M5 10h3v1h2v1h1v2H8v-1H6v-1H5zM19 10h-3v1h-2v1h-1v2h3v-1h2v-1h1zM8 16h2v-1h4v1h2v3H8z"],
 [white,"M9 17h6v1H9z"]);
 sprite(19,["#f48b54","M7 3h10v2h3v3h2v9h-2v3h-3v2H7v-2H4v-3H2V8h2V5h3z"],
 ["#ffda7c","M7 3h10v2h3v3h1v8h-3v3H6v-3H3V8h1V5h3z"],
 [ink,"M5 9h2v1h3v2H6v-1H5zM19 9h-2v1h-3v2h4v-1h1zM10 15h1v1h2v-1h1v2h-4z"],
 ["#ff6980","M3 12h6v3H3zM15 12h6v3h-6z"],
 ["#ffb3af","M4 13h1v2H4zM7 13h1v2H7zM16 13h1v2h-1zM19 13h1v2h-1z"],
 [pink,"M16 2h3v1h1V2h3v3h-1v1h-1v1h-2V6h-1V5h-2z"]);
 sprite(18,["#aa9ddd",face],[ink,"M5 11h5v2H5zM14 11h5v2h-5zM10 14h4v1h1v4h-1v1h-4v-1H9v-4h1z"],
 [pink,"M11 18h2v1h-2z"],[white,"M14 1h8v2h-2v2h-2v1h4v2h-8V6h2V4h2V3h-4z"]);
 // A smile and one bright tear distinguish gratitude from sadness.
 sprite(16,["#ee9541","M7 3h10v2h3v3h2v9h-2v3h-3v2H7v-2H4v-3H2V8h2V5h3z"],
 ["#ffda74","M7 3h10v2h3v3h1v8h-3v3H6v-3H3V8h1V5h3z"],
 [ink,"M5 9h2V8h2v1h1v4H5zM14 9h2V8h2v1h1v4h-5zM9 15h2v1h2v-1h2v2h-1v1h-4v-1H9z"],
 [white,"M6 9h2v2H6zM15 9h2v2h-2z"],[pink,"M4 14h4v2H4zM16 14h4v2h-4z"],
 [aqua,"M18 12h2v2h1v2h1v3h-2v1h-2v-1h-2v-3h1v-2h1z"],[white,"M17 16h2v2h-2z"],
 [red,"M1 2h3v1h1V2h3v4H7v1H6v1H4V7H3V6H2V5H1z"]);
 sprite(20,["#8b7ac4","M3 3h15v19H3z"],[white,"M5 4h12v16H5z"],["#739aca","M6 7h9v1H6zM6 10h7v1H6zM6 13h5v1H6z"],
 ["#ffb74f","M9 18v-4h2v-2h2v-2h2V8h2V6h2V4h2v2h2v2h-2v2h-2v2h-2v2h-2v2h-2v2z"],[red,"M18 6h1V4h2v2h2v2h-2v1z"],[ink,"M9 16h2v2H9z"]);
 sprite(29,["#b6cbde","M3 10V5h2V3h14v2h2v5h-2V6h-2V5H7v1H5v4z"],["#4276b1","M2 9h20v3h-2v5h-1v4H5v-4H4v-5H2z"],[aqua,"M3 9h18v2H3zM6 12h10v7H7v-3H6z"],[white,"M7 11h2v6H7zM10 2h4v2h-4z"]);
 sprite(22,[white,"M9 2h6v2h2v3h2v4h2v7h-2v2h-3v2H8v-2H5v-2H3v-7h2V7h2V4h2z"],["#ffb12b","M9 10h6v2h2v5h-2v2H9v-2H7v-5h2z"],[white,"M9 12h3v2H9z"]);
})();
