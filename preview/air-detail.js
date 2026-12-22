// Hand-drawn 24px silhouettes for the playground.
(()=>{
 const ink="#281d36",white="#fff8e4",light="#ffdf9a",pink="#ff8597",red="#ee4851",aqua="#80dafa";
 const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
 function sprite(id,...layers){
   const body=layers.map(([color,d])=>path(color,d)).join("");
   airIcons[id].svg='<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><g stroke="'+ink+'" stroke-width="2">'+body+'</g>'+body+'</svg>';
 }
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
 sprite(15,[light,"M2 14h2v-3h1V9h2V7h2v3H8v2H7v2h2v-1h2v3h-1v2H8v2H4v-2H2zM22 14h-2v-3h-1V9h-2V7h-2v3h1v2h1v2h-2v-1h-2v3h1v2h2v2h4v-2h2z"],
 [pink,"M2 18h3v2h2v2H2zM22 18h-3v2h-2v2h5z"],
 [white,"M11 2h2v4h-2zM5 3h2v1h1v2H6V5H5zM17 3h2v2h-1v1h-2V4h1z"],["#ff9b48","M11 9h2v2h-2z"]);
 sprite(21,[light,"M6 4h2v6h1V2h3v8h1V3h3v8h1V6h3v10h-2v3h-2v2H8v-2H6v-2H4v-3H2v-4h2v1h2z"],
 ["#e99056","M6 12h2v2h2v2H8v-1H6zM17 13h2v3h-2v2h-2v1h-3v-2h3v-2h2z"],[aqua,"M7 19h10v3H7z"],[white,"M2 4h1V2h2v2H4v2H2zM21 10h2v4h-2z"]);
 const face="M5 6h14v2h2v11h-2v2H5v-2H3V8h2z";
 const steam="M2 10H1V7h2V5H2V3h3v3H4v2h2v2zM18 10V7h2V5h-1V2h3v4h1v3h-2v1z";
 sprite(17,[red,face],["#ff9361","M5 7h14v3H5z"],[white,steam],
 [ink,"M5 10h3v1h2v1h1v2H8v-1H6v-1H5zM19 10h-3v1h-2v1h-1v2h3v-1h2v-1h1zM8 16h2v-1h4v1h2v3H8z"],
 [white,"M9 17h6v1H9z"]);
 const hands="M1 14h2v-3h2v2h2v-2h2v4h2v5H9v2H4v-2H2zM23 14h-2v-3h-2v2h-2v-2h-2v4h-2v5h2v2h5v-2h2z";
 sprite(19,[pink,face],[white,"M5 7h14v3H5z"],[ink,"M6 10h4v2H6zM14 10h4v2h-4zM11 15h2v2h-2z"],
 [light,hands],["#df8067","M4 14h1v4H4zM7 14h1v4H7zM16 14h1v4h-1zM19 14h1v4h-1z"],[aqua,"M20 2h1v2h1v3h-3V4h1z"]);
 sprite(18,["#aa9ddd",face],[ink,"M5 11h5v2H5zM14 11h5v2h-5zM10 14h4v1h1v4h-1v1h-4v-1H9v-4h1z"],
 [pink,"M11 18h2v1h-2z"],[white,"M14 1h8v2h-2v2h-2v1h4v2h-8V6h2V4h2V3h-4z"]);
 sprite(16,["#87cafa",face],[ink,"M6 11h2V9h2v3H8v1H6zM14 9h2v2h2v2h-2v-1h-2zM9 17h2v-1h2v1h2v1H9z"],[white,"M6 13h2v5H5v-3h1zM16 13h2v2h1v3h-3z"]);
 sprite(20,["#8b7ac4","M3 3h15v19H3z"],[white,"M5 4h12v16H5z"],["#739aca","M6 7h9v1H6zM6 10h7v1H6zM6 13h5v1H6z"],
 ["#ffb74f","M9 18v-4h2v-2h2v-2h2V8h2V6h2V4h2v2h2v2h-2v2h-2v2h-2v2h-2v2h-2v2z"],[red,"M18 6h1V4h2v2h2v2h-2v1z"],[ink,"M9 16h2v2H9z"]);
 sprite(29,["#b6cbde","M3 10V5h2V3h14v2h2v5h-2V6h-2V5H7v1H5v4z"],["#4276b1","M2 9h20v3h-2v5h-1v4H5v-4H4v-5H2z"],[aqua,"M3 9h18v2H3zM6 12h10v7H7v-3H6z"],[white,"M7 11h2v6H7zM10 2h4v2h-4z"]);
 sprite(22,[white,"M9 2h6v2h2v3h2v4h2v7h-2v2h-3v2H8v-2H5v-2H3v-7h2V7h2V4h2z"],["#ffb12b","M9 10h6v2h2v5h-2v2H9v-2H7v-5h2z"],[white,"M9 12h3v2H9z"]);
})();
