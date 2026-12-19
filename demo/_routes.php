<?php
/*
 * File: _routes.php
 * Desc: Defines the routing map for the application, including URIs, GET/POST parameters, and associated components.
 * Deps: none
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

// URIs
$ROUTE_ROOT = "/";

$ROUTE_HOME_ES = "inicio";
$ROUTE_PAGE_ES = "pagina";
$ROUTE_HOME_EN = "home";
$ROUTE_PAGE_EN = "page";
$ROUTE_HOME_JA = "ja/home";
$ROUTE_PAGE_JA = "ja/page";
$ROUTE_VIDEO = "video";
$ROUTE_DOTVIEW = "dotview";
$ROUTE_WEBSOCKET = "socket";
$ROUTE_PDF = "pdf";
$ROUTE_KIT = "kit";

$ROUTE_ES = "es";
$ROUTE_EN = "en";
$ROUTE_JA = "ja";
$ROUTE_ERROR = "error";
$ROUTE_LOGIN = "login";
$ROUTE_LOGOUT = "logout";
$ROUTE_DEMO = "demo";

// Default components to include on each route
$COMPONENTS_EMPTY = ["COMPONENT" => ["nav#spa-nav" => "", "footer#spa-foot" => ""]];
$ROOT_COMPONENTS = ["COMPONENT" => ["nav#spa-nav" => "/sidebar.php", "footer#spa-foot" => ""]];

// Route definitions
$routes = [
  // Format: "/uri" => ["URI" => "/file.php", "GET" => [...], "POST" => [...], "COMPONENT" => [...]]

  // "/"
  "{$ROUTE_ROOT}" => ["URI" => "/main.example.php", ...$ROOT_COMPONENTS],
  "/{$ROUTE_ES}" => ["URI" => "", "GET" => ["lang" => "es"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_EN}" => ["URI" => "", "GET" => ["lang" => "en"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_JA}" => ["URI" => "", "GET" => ["lang" => "ja"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_HOME_ES}" => ["URI" => "/main.example.php", "GET" => ["lang" => "es"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_HOME_EN}" => ["URI" => "/main.example.php", "GET" => ["lang" => "en"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_HOME_JA}" => ["URI" => "/main.example.php", "GET" => ["lang" => "ja"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_PAGE_ES}" => ["URI" => "/page.example.php", "GET" => ["lang" => "es"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_PAGE_EN}" => ["URI" => "/page.example.php", "GET" => ["lang" => "en"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_PAGE_JA}" => ["URI" => "/page.example.php", "GET" => ["lang" => "ja"], ...$ROOT_COMPONENTS],
  "/{$ROUTE_VIDEO}" => ["URI" => "/video.example.php", "GET" => [], ...$ROOT_COMPONENTS],
  "/{$ROUTE_KIT}" => ["URI" => "/kit.html", ...$ROOT_COMPONENTS, "METADATA" => [
    "title" => "UI Kit | SPA.php",
    "description" => "Explore the controls, layouts and themes included with SPA.php.",
    "canonical" => "https://spa.byuwur.co/demo/kit",
  ]],
  "/{$ROUTE_DOTVIEW}" => ["URI" => "/dotview.html", ...$ROOT_COMPONENTS, "METADATA" => [
    "title" => "dotview | SPA.php",
    "description" => "Try the eight .view libraries and the Markdown editor.",
    "canonical" => "https://spa.byuwur.co/demo/dotview",
  ]],
  //"/{$ROUTE_WEBSOCKET}" => ["URI" => "/websocket.example.php", "GET" => [], ...$ROOT_COMPONENTS],
  "/{$ROUTE_PDF}" => ["FILE" => "/img/pdf/sample.pdf"],
];

// Link aliases | <a> href prints
switch ($APP_LANG) {
  case "es":
  default:
    $ROUTE_HOME = "inicio";
    $ROUTE_PAGE = "pagina";
    break;
  case "en":
  case "ja":
    $ROUTE_HOME = "home";
    $ROUTE_PAGE = "page";
    break;
}
