<?php
/*
 * File: _functions.php
 * Desc: Declares project-wide functions for multiple purposes
 * Deps: none
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

// ===== ROUTE METADATA =====

/** Expand route fields into a single value for each supported HTML head tag. */
function route_metadata_values(array $metadata): array
{
  $values = [
    "og:title" => $metadata["title"] ?? null,
    "twitter:title" => $metadata["title"] ?? null,
    "og:description" => $metadata["description"] ?? null,
    "twitter:description" => $metadata["description"] ?? null,
    "og:url" => $metadata["canonical"] ?? null,
    "og:image" => $metadata["image"] ?? null,
    "twitter:image" => $metadata["image"] ?? null,
  ];
  return array_filter(array_replace($values, $metadata), static function ($value, $key) {
    $pageField = in_array($key, ["title", "canonical", "description", "robots"], true);
    // Only Open Graph and Twitter metadata may use a colon-separated property name.
    $socialField = preg_match('/^(og|twitter):[a-z0-9_:-]+$/D', $key);
    return is_string($value) && ($pageField || $socialField);
  }, ARRAY_FILTER_USE_BOTH);
}

/** Render route metadata in the initial head, preserving shell defaults for client navigation. */
function render_route_metadata(array $metadata, array $defaults = []): string
{
  $route = route_metadata_values($metadata);
  $defaults = route_metadata_values($defaults);
  $tags = [];
  foreach (array_replace($defaults, $route) as $key => $value) {
    $value = htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, "UTF-8");
    $marker = "";
    if (isset($route[$key])) {
      $marker = " data-spa-metadata";
      if (isset($defaults[$key])) {
        $marker .= ' data-spa-default="' . htmlspecialchars($defaults[$key], ENT_QUOTES | ENT_SUBSTITUTE, "UTF-8") . '"';
      }
    }
    if ($key === "title") $tags[] = /* HTML */ "<title{$marker}>{$value}</title>";
    elseif ($key === "canonical") $tags[] = /* HTML */ "<link rel=\"canonical\" href=\"{$value}\"{$marker} />";
    else {
      $attribute = str_starts_with($key, "og:") ? "property" : "name";
      $tags[] = /* HTML */ "<meta {$attribute}=\"{$key}\" content=\"{$value}\"{$marker} />";
    }
  }
  return implode("\n", $tags);
}

// ===== API FUNCTIONS =====

/**
 * Safely encodes PHP values for inline JavaScript.
 * @param mixed $value Value to encode
 * @return string JavaScript-safe JSON literal
 */
function js_encode($value): string
{
  $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT);
  if ($json === false)
    return "null";
  return $json;
}

/** 
 * Sends a JSON response with status, error, message, and optional data, then terminates the script.
 * Existing output buffers are discarded first so accidental output cannot corrupt the JSON document.
 * @param int $status HTTP status code.
 * @param bool $error Indicates if the response represents an error.
 * @param string $message Message to include in the response.
 * @param array $data Additional data to include in the response.
 * @return void
 */
function api_respond(int $status, bool $error, string $message, array $data = []): void
{
  // Discard framework/application noise before headers and the one intended JSON body.
  while (ob_get_level() > 0)
    ob_end_clean();
  $response = new stdClass();
  $response->status = $status;
  $response->error = $error;
  $response->message = $message;
  $response->data = $data;
  $body = json_encode($response, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
  if ($body === false) {
    error_log("api_respond(): " . json_last_error_msg());
    $status = 500;
    $body = '{"status":500,"error":true,"message":"Unable to encode response.","data":[]}';
  }
  http_response_code($status);
  header("Content-Type: application/json; charset=UTF-8");
  echo $body;
  exit;
}

// ===== HTTP REQUESTS =====

/** 
 * Makes an HTTP POST request to a given URL with optional GET and POST parameters.
 * @param string $url The URL to send the request to.
 * @param array $get GET parameters to include in the request.
 * @param array $post POST parameters to include in the request.
 * @param bool $json_decode Whether to try to decode the JSON response.
 * @param bool $clog_error Whether it logs the error through frontend's console.
 * @return mixed The response from the request, optionally JSON-decoded when valid.
 */
function make_http_request(string $url, array $get = [], array $post = [], bool $json_decode = false, bool $clog_error = false)
{
  if (!validate_value($url, "url")) {
    if ($clog_error)
      console_error("CURL ERROR: Invalid URL.");
    error_log("CURL ERROR: Invalid URL.");
    return null;
  }
  global $TO_HOME, $SYSTEM_ROOT;
  $session_origin = rtrim((string) validate_value($_ENV["APP_URL"] ?? null, "url"), "/");
  $is_session_origin = $session_origin !== "" && ($url === $session_origin || str_starts_with($url, "{$session_origin}/"));
  $forward_session = $is_session_origin && filter_var($_ENV["ALLOW_POST_SESSION_ID"] ?? false, FILTER_VALIDATE_BOOLEAN);
  if ($forward_session) {
    if (session_status() != PHP_SESSION_NONE)
      session_write_close();
    $post[session_name()] = session_id();
  }
  $req = curl_init();
  if (count($get)) {
    $fragment = "";
    $fragment_position = strpos($url, "#");
    if ($fragment_position !== false) {
      $fragment = substr($url, $fragment_position);
      $url = substr($url, 0, $fragment_position);
    }
    $separator = "?";
    if (str_contains($url, "?")) {
      $separator = "&";
      if (str_ends_with($url, "?") || str_ends_with($url, "&"))
        $separator = "";
    }
    $url .= $separator . http_build_query($get) . $fragment;
  }
  curl_setopt($req, CURLOPT_URL, $url);
  curl_setopt($req, CURLOPT_POST, 1);
  curl_setopt($req, CURLOPT_POSTFIELDS, http_build_query($post));
  curl_setopt($req, CURLOPT_CONNECTTIMEOUT, 10);
  curl_setopt($req, CURLOPT_TIMEOUT, 30);
  curl_setopt($req, CURLOPT_VERBOSE, ($_ENV["APP_ENV"] ?? "PROD") === "DEV");
  curl_setopt($req, CURLOPT_RETURNTRANSFER, true);
  $cert_file = file_exists("{$TO_HOME}/spa.php/cacert.pem") ? "{$SYSTEM_ROOT}/spa.php/cacert.pem" : "{$SYSTEM_ROOT}/cacert.pem";
  curl_setopt($req, CURLOPT_CAINFO, $cert_file);
  $response = curl_exec($req);
  // A transport error may follow a completed remote mutation. Never replay POST.
  if (curl_errno($req)) {
    if ($clog_error)
      console_error("CURL (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req));
    error_log("CURL (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req));
  }
  if ($forward_session && session_status() == PHP_SESSION_NONE)
    session_start();
  if (!$json_decode)
    return $response;
  $json_decoded = json_decode($response, true);
  if (json_last_error() === JSON_ERROR_NONE)
    return $json_decoded;
  if ($clog_error)
    console_warn("Request ({$url}) couldn't be JSON decoded.");
  error_log("Request ({$url}) couldn't be JSON decoded.");
  return $response;
}

/** 
 * Makes an HTTP CURL request to a given URL to check if responds correctly (200 - 299).
 * @param string $url The URL to send the request to.
 * @param bool $clog_error Whether it logs the error through frontend's console.
 * @return bool Whether the remote response status is between 200 and 299.
 */
function remote_file_exists(string $url, bool $clog_error = false): bool
{
  if (!validate_value($url, "url")) {
    if ($clog_error)
      console_error("CURL ERROR: Invalid URL.");
    error_log("CURL ERROR: Invalid URL.");
    return false;
  }
  global $TO_HOME, $SYSTEM_ROOT;
  $req = curl_init();
  curl_setopt($req, CURLOPT_URL, $url);
  curl_setopt($req, CURLOPT_NOBODY, true);
  curl_setopt($req, CURLOPT_FOLLOWLOCATION, true);
  curl_setopt($req, CURLOPT_CONNECTTIMEOUT, 10);
  curl_setopt($req, CURLOPT_TIMEOUT, 30);
  curl_setopt($req, CURLOPT_VERBOSE, ($_ENV["APP_ENV"] ?? "PROD") === "DEV");
  curl_setopt($req, CURLOPT_RETURNTRANSFER, true);
  $cert_file = file_exists("{$TO_HOME}/spa.php/cacert.pem") ? "{$SYSTEM_ROOT}/spa.php/cacert.pem" : "{$SYSTEM_ROOT}/cacert.pem";
  curl_setopt($req, CURLOPT_CAINFO, $cert_file);
  curl_exec($req);
  if (curl_errno($req)) {
    if ($clog_error)
      console_error("CURL HTTP2 (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req) . " = Switching to HTTP1.1");
    error_log("CURL HTTP2 (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req) . " = Switching to HTTP1.1");
    curl_setopt($req, CURLOPT_HTTP_VERSION, CURL_HTTP_VERSION_1_1);
    curl_exec($req);
  }
  if (curl_errno($req)) {
    if ($clog_error)
      console_error("CURL HTTP1.1 (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req));
    error_log("CURL HTTP1.1 (" . curl_getinfo($req, CURLINFO_HTTP_CODE) . ") ERROR: " . curl_error($req));
  }
  $http_code = curl_getinfo($req, CURLINFO_RESPONSE_CODE);
  return $http_code >= 200 && $http_code <= 299;
}

// ===== RUNTIME ENVIRONMENT =====

/**
 * Checks if a given TCP port is currently in use on localhost.
 * @param int $port The port number to check (e.g. 8080 or 6969).
 * @param bool $is_cli Is cli used by this operation. Optional; uses the declared default when omitted.
 * @return bool True if the port is active, false otherwise.
 */
function is_port_in_use(int $port, bool $is_cli = false): bool
{
  if ($port < 1 || $port > 65535) {
    if (!$is_cli)
      console_error("PORT ERROR: Invalid port number ({$port}). Must be 1 <= PORT <= 65535.");
    else
      echo "🔴 PORT ERROR: Invalid port number ({$port}). Must be 1 <= PORT <= 65535.";
    return false;
  }
  $connection = @fsockopen('127.0.0.1', $port);
  if (is_resource($connection)) {
    fclose($connection);
    if (!$is_cli)
      console_warn("⚠️ Webocket already running on port {$port}.");
    else
      echo "⚠️ Websocket already running on port {$port}.";
    return true;
  }
  return false;
}

/**
 * Gets the executable from where PHP is currently running.
 * @return string Absolute PHP path.
 */
function php_where(): string
{
  // Try PHP binary
  $php_path = dirname(std_dir_separator(PHP_BINARY)) . "/php.exe";
  if (is_file($php_path))
    return $php_path;
  $cgi_path = dirname(std_dir_separator(PHP_BINARY)) . "/php-cgi.exe";
  if (is_file($cgi_path))
    return $cgi_path;
  // Try PHP PATH
  $output = [];
  $code = -1;
  exec("where php", $output, $code);
  if (reset($output) && $code == 0)
    return reset($output);
  // Try PHP-CGI PATH
  $output = [];
  $code = -1;
  exec("where php-cgi", $output, $code);
  if (reset($output) && $code == 0)
    return reset($output);
  // Try INI path
  $ini = std_dir_separator(PHP_BINDIR) . "/php.exe";
  if (is_file($ini))
    return $ini;
  // Fallback
  return 'php';
}

// ===== INPUT VALIDATION =====

/** 
 * Validates a value against a specified type and sanitizes it accordingly, returning NULL if the value is invalid.
 * @param mixed $input The value to validate.
 * @param string $type The type to validate against. Defaults to "string".
 * Valid types are "string", "int", "float", "boolean", "regex", "date", "json", "uuid", "domain", "email", "ip", "mac", "url".
 * @param array $options Assoc. array of options. Valid keys are:
 * "min"(int|float) & "max"(int|float) for "int" or "float" types.
 * "pattern"(regexp) for "regex" type.
 * "allowed_tags"(string[]) for strip_tags.
 * @return mixed The validated value or null if invalid.
 */
function validate_value($input, string $type = "string", array $options = [])
{
  if (
    !isset($input) ||
    $input === "null" ||
    $input === ""
  )
    return null;
  if (is_array($input) || is_object($input))
    return null;
  $type = strtolower($type);
  $raw_input = is_string($input) ? trim($input) : $input;
  $check_range = function ($value) use ($options) {
    if (isset($options["min"]) && $value < $options["min"])
      return null;
    if (isset($options["max"]) && $value > $options["max"])
      return null;
    return $value;
  };
  switch ($type) {
    case "string":
    default:
      $value = strip_tags((string) $raw_input, $options["allowed_tags"] ?? []);
      $value = htmlspecialchars($value, ENT_QUOTES, "UTF-8", false);
      if (isset($options["allowed_tags"]) && is_array($options["allowed_tags"]))
        foreach ($options["allowed_tags"] as $tag)
          $value = str_replace(
            ["&lt;{$tag}&gt;", "&lt;/{$tag}&gt;", "&lt;{$tag}/&gt;"],
            ["<{$tag}>", "</{$tag}>", "<{$tag}/>"],
            $value
          );
      return $value;
    case "boolean":
    case "bool":
      return filter_var($raw_input, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    case "int":
    case "integer":
      $value = filter_var($raw_input, FILTER_VALIDATE_INT, FILTER_NULL_ON_FAILURE);
      return $value === null ? null : $check_range($value);
    case "float":
    case "double":
      $value = filter_var($raw_input, FILTER_VALIDATE_FLOAT, FILTER_NULL_ON_FAILURE);
      return $value === null ? null : $check_range($value);
    case "email":
      return filter_var($raw_input, FILTER_VALIDATE_EMAIL) ?: null;
    case "url":
      return filter_var($raw_input, FILTER_VALIDATE_URL) ?: null;
    case "ip":
      return filter_var($raw_input, FILTER_VALIDATE_IP) ?: null;
    case "domain":
      return filter_var($raw_input, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME) ?: null;
    case "mac":
      return filter_var($raw_input, FILTER_VALIDATE_MAC) ?: null;
    case "encoded":
      return filter_var($raw_input, FILTER_SANITIZE_ENCODED);
    case "regex":
      if (!isset($options["pattern"]) || $options["pattern"] === "")
        return null;
      return preg_match($options["pattern"], (string) $raw_input) ? (string) $raw_input : null;
    case "date":
      return strtotime((string) $raw_input) !== false ? (string) $raw_input : null;
    case "json":
      json_decode((string) $raw_input);
      return json_last_error() === JSON_ERROR_NONE ? (string) $raw_input : null;
    case "uuid":
      // Accept the five hexadecimal groups of a UUID without restricting its version.
      return preg_match("/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i", (string) $raw_input) ? (string) $raw_input : null;
  }
  return null;
}

/**
 * Validates if an array contains ALL the specified keys (strict) or AT LEAST ONE of the (relaxed) and returns the array of invalid keys.
 * @param array $array The associative array to validate.
 * @param array $required Assoc. array of keys to validate with its type [$key => $type].
 * @param bool $strict Condition to check if ALL (strict) or AT LEAST ONE (relaxed) of them must be valid.
 * @return array The invalid fields. If length's zero (0) then conditions are fulfilled.
 */
function validate_keys(array $array, array $required, bool $strict = true): array
{
  $invalid = [];
  foreach ($required as $key => $type)
    if (validate_value($array[$key] ?? null, $type ?? "string") === null)
      $invalid[] = $key;
  if ($strict)
    return $invalid;
  return count($invalid) < count($required) ? [] : $invalid;
}

/**
 * Validates if an array contains ALL the specified keys (strict) or AT LEAST ONE of the (relaxed) and returns the array of invalid keys.
 * Depending whether you choose to crash so API responds or just return the error message.
 * @param string $method Query method used on validation.
 * @param array $array The associative array to validate.
 * @param array $required Assoc. array of keys to validate with its type [$key => $type].
 * @param bool $strict Condition to check if ALL (strict) or AT LEAST ONE (relaxed) of them must be valid.
 * @param bool $crash Condition to check if the app crashes or just returns the error string.
 * @return string The invalid fields message. If length's zero (0) then conditions are fulfilled.
 */
function api_validate_keys(string $method, array $array, array $required, bool $strict = true, bool $crash = true): string
{
  $invalid = validate_keys($array, $required, $strict);
  if (count($invalid)) {
    $err = "Parámetros inválidos: ({$method})";
    if ($_ENV["APP_ENV"] === "DEV")
      $err .= " [Missing fields " . implode(", ", $invalid) . "]";
    if ($crash)
      api_respond(400, true, $err);
    else
      return $err;
  }
  return "";
}

/**
 * Checks an array of objects and returns the list of all the keys present in all the elements of the array.
 * @param array $array The array of objects to be checked
 * @return array The list of common keys in all the elements of the array.
 */
function common_keys(array $array): array
{
  if (empty($array))
    return [];
  $common = array_keys(reset($array));
  foreach ($array as $item)
    $common = array_intersect($common, array_keys($item));
  return array_values($common);
}

// ===== DATABASE QUERIES =====

/**
 * Builds a SQL query string based on the specified method, columns, table, fields, conditions, and other parameters.
 * This function dynamically constructs SQL queries for CRUD operations (Create, Read, Update, Delete) with optional JOINs and conditions.
 * SQL fragments such as columns, table, end, nested, and joins must come from application code. Only values are parameterized.
 *
 * @param string $method The type of SQL operation: [C]REATE, [R]EAD, [U]PDATE, [D]ELETE.
 * @param string $columns The columns to be selected in the operation.
 * @param string $table The name of the table to perform the operation on.
 * @param array $fields The VALID fields to include in the INSERT or UPDATE operations.
 * @param array $conditions The conditions to apply in the WHERE clause. (i.e. $_GET)
 * @param string $end Additional SQL syntax to append at the end of the query (e.g., ORDER BY, LIMIT).
 * @param array $valid A mapping of valid fields, their types, and columns for validation against the provided fields and conditions. e.g. {column, type, condition}
 * @param array $params Custom conditions that involve more complex logic (optional - not recommended due to performance).
 * @param array $nested Custom conditions that involve more complex logic (optional - not recommended due to performance).
 * @param array $joins An array of JOINs to be included in the query (optional - not recommended due to performance).
 * @param array $options Build options. "strict" rejects invalid fields. "allow_full_table" explicitly authorizes UPDATE/DELETE without a built condition and defaults to false.
 * @return stdClass An object containing the built query string, joins, fields, conditions, parameter types, and parameter values.
 */
function build_sql_query(string $method, string $columns, string $table, array $fields, array $conditions, string $end, array $valid, array $params = [], array $nested = [], array $joins = [], array $options = []): stdClass
{
  // Initialize the return object with default properties
  $return = new stdClass();
  $return->method = "";
  $return->query = "";
  $return->joins = [];
  $return->fields = [];
  $return->field_keys = [];
  $return->conditions = [];
  $return->param_types = "";
  $return->param_values = [];
  $return->params = $params;
  $return->valid = $valid;
  $return->error = false;
  $return->message = "";
  // Failure return
  $fail = function (string $message) use ($return): stdClass {
    $return->error = true;
    $return->message = $message;
    return $return;
  };
  // Options
  $strict = (bool) ($options["strict"] ?? false);
  $allow_full_table = (bool) ($options["allow_full_table"] ?? false);

  // Validate builder metadata before concatenating trusted SQL fragments.
  $method = strtoupper(trim($method));
  $return->method = $method;
  if (!in_array($method, ["C", "R", "U", "D"], true))
    return $fail("Invalid query method.");
  if (trim($table) === "")
    return $fail("Invalid query table.");
  if ($method === "R" && trim($columns) === "")
    return $fail("Invalid query columns.");

  foreach ($valid as $valid_key => $valid_value) {
    if (!is_array($valid_value) || trim((string) ($valid_value["column"] ?? "")) === "")
      return $fail("Invalid SQL definition for {$valid_key}.");
    if (!in_array($valid_value["type"] ?? "", ["i", "d", "s", "b"], true))
      return $fail("Invalid SQL parameter type for {$valid_key}.");
  }
  foreach ($params as $index => $param)
    if (!is_array($param))
      return $fail("Invalid SQL data at index {$index}.");
  // Strict mode catches filter and nested-condition typos instead of silently ignoring them.
  if ($strict) {
    $condition_keys = array_keys($valid);
    foreach ($valid as $valid_key => $valid_value) {
      $condition = strtolower(trim((string) ($valid_value["condition"] ?? "equal")));
      $condition = preg_replace("/\s+/", " ", $condition);
      if (in_array($condition, ["between", "between symmetric", "symmetric"], true)) {
        $condition_keys[] = "{$valid_key}_from";
        $condition_keys[] = "{$valid_key}_to";
      }
    }
    foreach (array_keys($conditions) as $condition_key)
      if (!in_array($condition_key, $condition_keys, true))
        return $fail("Invalid SQL condition field: {$condition_key}.");
    foreach (array_keys($nested) as $nested_key)
      if (!array_key_exists($nested_key, $valid))
        return $fail("Invalid nested SQL field: {$nested_key}.");
  }

  // Process JOINs based on valid fields and provided joins
  foreach ($valid as $valid_key => $valid_value) {
    foreach ($joins as $join) {
      if (!is_array($join) || !isset($join["join_columns"]) || !is_array($join["join_columns"])) {
        if ($strict)
          return $fail("Invalid JOIN definition.");
        continue;
      }
      if (!array_key_exists($valid_key, $join["join_columns"]))
        continue;
      $join_column = $join["join_columns"][$valid_key];
      if (
        !is_array($join_column)
        || trim((string) ($join["join_type"] ?? "")) === ""
        || trim((string) ($join["join_table"] ?? "")) === ""
        || trim((string) ($join_column["condition"] ?? "")) === ""
        || trim((string) ($join_column["custom"] ?? "")) === ""
      ) {
        if ($strict)
          return $fail("Invalid JOIN definition for {$valid_key}.");
        continue;
      }
      $return->joins[] = "{$join["join_type"]} {$join["join_table"]} ON {$valid_value["column"]} {$join_column["condition"]} {$join["join_table"]}.{$join_column["custom"]}";
    }
  }
  $return->joins = array_values(array_unique($return->joins));

  // Use the valid map as the canonical field order and retain API keys for direct execution.
  $requested_fields = count($fields) ? array_values(array_unique($fields)) : array_keys($valid);
  if ($strict)
    foreach ($requested_fields as $field)
      if (!array_key_exists($field, $valid))
        return $fail("Invalid SQL field: {$field}.");
  if ($strict && in_array($method, ["C", "U"], true))
    foreach ($params as $index => $param)
      foreach ($requested_fields as $field)
        if (array_key_exists($field, $valid) && !array_key_exists($field, $param))
          return $fail("Missing SQL field {$field} at index {$index}.");
  $common_fields = count($params) ? common_keys($params) : $requested_fields;
  foreach ($valid as $valid_key => $valid_value) {
    if ($method == "R" || $method == "D")
      break; // Skip if the method is READ or DELETE
    if (in_array($valid_key, $requested_fields, true) && in_array($valid_key, $common_fields, true)) {
      $return->fields[] = $valid_value["column"];
      $return->field_keys[] = $valid_key;
      $return->param_types .= $valid_value["type"];
    }
  }
  if (in_array($method, ["C", "U"], true) && !count($return->fields))
    return $fail("No valid fields were provided for the query.");

  // Process conditions for WHERE clauses. Keep symbols because normalize_string() strips SQL operators.
  foreach ($valid as $valid_key => $valid_value) {
    if ($method == "C")
      break; // Skip if the method is CREATE
    $condition = strtolower(trim((string) ($valid_value["condition"] ?? "equal")));
    $condition = preg_replace("/\s+/", " ", $condition);
    $has_condition = array_key_exists($valid_key, $conditions)
      || (in_array($condition, ["between", "between symmetric", "symmetric"], true)
        && isset($conditions["{$valid_key}_from"], $conditions["{$valid_key}_to"]));
    if ($has_condition) {
      if (array_key_exists($valid_key, $nested))
        continue; // Skip if the condition is custom
      if (isset($valid_value["condition"])) {
        switch ($condition) { // Handle conditions
          case "equal":
          case "=":
            $return->conditions[] = "{$valid_value["column"]} = ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "is null":
            $return->conditions[] = "{$valid_value["column"]} IS NULL";
            break;
          case "is not null":
            $return->conditions[] = "{$valid_value["column"]} IS NOT NULL";
            break;
          case "not equal":
          case "!=":
          case "<>":
            $return->conditions[] = "{$valid_value["column"]} != ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "gt":
          case "greater":
          case ">":
            $return->conditions[] = "{$valid_value["column"]} > ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "lt":
          case "less":
          case "<":
            $return->conditions[] = "{$valid_value["column"]} < ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "goq":
          case "gte":
          case "greater or equal":
          case ">=":
            $return->conditions[] = "{$valid_value["column"]} >= ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "loq":
          case "lte":
          case "less or equal":
          case "<=":
            $return->conditions[] = "{$valid_value["column"]} <= ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "in":
            if (!isset($conditions[$valid_key]) || !is_array($conditions[$valid_key])) {
              if ($strict)
                return $fail("Invalid IN condition for {$valid_key}.");
              break;
            }
            $values = array_values($conditions[$valid_key]);
            if (!count($values)) {
              // Avoid invalid IN () syntax while preserving empty-set semantics.
              $return->conditions[] = "0 = 1";
              break;
            }
            $placeholders = implode(", ", array_fill(0, count($values), "?"));
            $return->conditions[] = "{$valid_value["column"]} IN ({$placeholders})";
            $return->param_types .= str_repeat($valid_value["type"], count($values));
            $return->param_values = [...$return->param_values, ...$values];
            break;
          case "not in":
            if (!isset($conditions[$valid_key]) || !is_array($conditions[$valid_key])) {
              if ($strict)
                return $fail("Invalid NOT IN condition for {$valid_key}.");
              break;
            }
            $values = array_values($conditions[$valid_key]);
            if (!count($values)) {
              // NOT IN [] matches everything, so strict mutations must reject it as a scope.
              if ($strict && in_array($method, ["U", "D"], true))
                return $fail("Empty NOT IN cannot scope a mutation.");
              $return->conditions[] = "1 = 1";
              break;
            }
            $placeholders = implode(", ", array_fill(0, count($values), "?"));
            $return->conditions[] = "{$valid_value["column"]} NOT IN ({$placeholders})";
            $return->param_types .= str_repeat($valid_value["type"], count($values));
            $return->param_values = [...$return->param_values, ...$values];
            break;
          case "between":
            if (!isset($conditions["{$valid_key}_from"]) || !isset($conditions["{$valid_key}_to"])) {
              if ($strict)
                return $fail("Invalid BETWEEN condition for {$valid_key}.");
              break;
            }
            $return->conditions[] = "{$valid_value["column"]} BETWEEN ? AND ?";
            $return->param_types .= "{$valid_value["type"]}{$valid_value["type"]}"; // Add double conditions value for betweens
            $return->param_values[] = $conditions["{$valid_key}_from"];
            $return->param_values[] = $conditions["{$valid_key}_to"];
            break;
          case "like":
            $return->conditions[] = "{$valid_value["column"]} LIKE ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "starts with":
            $return->conditions[] = "{$valid_value["column"]} LIKE ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = "{$conditions[$valid_key]}%"; // Add wildcard at the end
            break;
          case "ends with":
            $return->conditions[] = "{$valid_value["column"]} LIKE ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = "%{$conditions[$valid_key]}"; // Add wildcard at the beginning
            break;
          case "contains":
            $return->conditions[] = "{$valid_value["column"]} LIKE ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = "%{$conditions[$valid_key]}%"; // Add wildcards at both ends
            break;
          case "between symmetric":
          case "symmetric":
            if (!isset($conditions["{$valid_key}_from"]) || !isset($conditions["{$valid_key}_to"])) {
              if ($strict)
                return $fail("Invalid symmetric condition for {$valid_key}.");
              break;
            }
            // MySQL lacks BETWEEN SYMMETRIC; LEAST/GREATEST keeps the same behavior.
            $return->conditions[] = "{$valid_value["column"]} BETWEEN LEAST(?, ?) AND GREATEST(?, ?)";
            $return->param_types .= str_repeat($valid_value["type"], 4);
            $return->param_values[] = $conditions["{$valid_key}_from"];
            $return->param_values[] = $conditions["{$valid_key}_to"];
            $return->param_values[] = $conditions["{$valid_key}_from"];
            $return->param_values[] = $conditions["{$valid_key}_to"];
            break;
          case "match":
            if (!isset($conditions[$valid_key])) {
              if ($strict)
                return $fail("Invalid MATCH condition for {$valid_key}.");
              break;
            }
            $return->conditions[] = "MATCH({$valid_value["column"]}) AGAINST(?)";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          case "regex":
          case "regexp":
            if (!isset($conditions[$valid_key]) || !is_string($conditions[$valid_key])) {
              if ($strict)
                return $fail("Invalid REGEXP condition for {$valid_key}.");
              break;
            }
            $return->conditions[] = "{$valid_value["column"]} REGEXP ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
          default:
            if ($strict)
              return $fail("Invalid SQL condition for {$valid_key}: {$condition}.");
            $return->conditions[] = "{$valid_value["column"]} = ?";
            $return->param_types .= $valid_value["type"];
            $return->param_values[] = $conditions[$valid_key];
            break;
        }
      } else {
        $return->conditions[] = "{$valid_value["column"]} = ?";
        $return->param_types .= $valid_value["type"];
        $return->param_values[] = $conditions[$valid_key]; // Add condition value
      }
    }
  }
  // Process custom conditions
  foreach ($valid as $valid_key => $valid_value) {
    if ($method == "C")
      break; // Skip if the method is CREATE
    if (array_key_exists($valid_key, $nested)) {
      $nested_value = $nested[$valid_key];
      if (
        !is_array($nested_value)
        || trim((string) ($nested_value["condition"] ?? "")) === ""
        || trim((string) ($nested_value["custom"] ?? "")) === ""
      )
        return $fail("Invalid nested SQL condition for {$valid_key}.");
      $placeholder_count = substr_count($nested_value["custom"], "?");
      if ($placeholder_count > 0 && !array_key_exists($valid_key, $conditions))
        return $fail("Missing nested SQL values for {$valid_key}.");
      $nested_values = [];
      if ($placeholder_count > 0) {
        $nested_values = is_array($conditions[$valid_key])
          ? array_values($conditions[$valid_key])
          : array_fill(0, $placeholder_count, $conditions[$valid_key]);
        if (count($nested_values) !== $placeholder_count)
          return $fail("Invalid nested SQL value count for {$valid_key}.");
      }
      $return->conditions[] = "{$valid_value["column"]} {$nested_value["condition"]} {$nested_value["custom"]}";
      $return->param_types .= str_repeat($valid_value["type"], $placeholder_count);
      $return->param_values = [...$return->param_values, ...$nested_values];
    }
  }

  // Relaxed validation must never imply permission for a full-table mutation.
  // That destructive scope requires its own explicit authorization.
  if (in_array($method, ["U", "D"], true) && !count(array_diff($return->conditions, ["1 = 1"])) && !$allow_full_table)
    return $fail("Refusing to build an unscoped mutation.");

  // Build the SQL query. The trusted ending also applies to UPDATE/DELETE for LIMIT support.
  $end = trim($end);
  switch ($method) {
    case "C": // CREATE
      $return->query = "INSERT INTO {$table}";
      if (!empty($return->fields))
        $return->query .= " (" . implode(", ", $return->fields) . ") VALUES";
      else
        $return->query .= " VALUES";
      if (count($return->fields))
        $return->query .= " (" . str_repeat("?, ", count($return->fields) - 1) . "?)";
      else
        $return->query .= " (" . str_repeat("?, ", count($valid) - 1) . "?)";
      break;
    case "R": // READ
      $return->query = "SELECT {$columns} FROM {$table}";
      if (!empty($return->joins))
        $return->query .= " " . implode(" ", $return->joins);
      if (!empty($return->conditions))
        $return->query .= " WHERE " . implode(" AND ", $return->conditions);
      if ($end !== "")
        $return->query .= " {$end}";
      break;
    case "U": // UPDATE
      $return->query = "UPDATE {$table}";
      if (!empty($return->joins))
        $return->query .= " " . implode(" ", $return->joins);
      if (!empty($return->fields))
        $return->query .= " SET " . implode(" = ?, ", $return->fields) . " = ?";
      if (!empty($return->conditions))
        $return->query .= " WHERE " . implode(" AND ", $return->conditions);
      if ($end !== "")
        $return->query .= " {$end}";
      break;
    case "D": // DELETE
      $return->query = "DELETE FROM {$table}";
      if (!empty($return->joins))
        $return->query .= " " . implode(" ", $return->joins);
      if (!empty($return->conditions))
        $return->query .= " WHERE " . implode(" AND ", $return->conditions);
      if ($end !== "")
        $return->query .= " {$end}";
      break;
  }
  // Return the built query and related data
  return $return;
}

/**
 * Executes a prepared SQL query using the provided mysqli connection, handling different types of SQL operations (CRUD).
 * It supports both single and batch execution of queries with dynamic binding of parameters.
 * A built query can be executed directly: execute_sql_query($mysqli, $built, ["throw" => true]).
 * Use "throw" inside caller-owned transactions so the caller can roll back the complete workflow.
 *
 * @param mysqli $mysqli The MySQLi connection object used to execute the query.
 * @param string|stdClass $query The SQL query string or object returned by build_sql_query().
 * @param string|array $param_types A parameter type string, or execution options when a built query object is provided.
 * @param array $param_values An array of values corresponding to the parameters defined in $param_types.
 * @param array $fields The fields involved in the query, particularly used for INSERT and UPDATE operations.
 * @param array $param_data An array of data arrays to be used in batch operations (for INSERT/UPDATE).
 * @param array $valid A mapping of valid fields for validation against the provided fields and conditions.
 * @param array $options Execution options: "throw", "fail_fast", "allow_empty", and "allow_noop".
 * @return stdClass An object containing the status, error flag, error number, message, and result data (if any).
 */
function execute_sql_query($mysqli, string|stdClass $query, string|array $param_types = "", array $param_values = [], array $fields = [], array $param_data = [], array $valid = [], array $options = []): stdClass
{
  // Initialize the return object with default values
  $return = new stdClass();
  $return->status = 200;
  $return->error = false;
  $return->errno = 0;
  $return->message = "";
  $return->data = [];
  $return->method = "";
  $return->rows = 0;
  $return->affected = 0;
  $return->affected_rows = 0;
  $return->insert_id = 0;
  $return->insert_ids = [];
  $return->successes = 0;
  $return->errors = 0;

  // Built-query mode carries the query, binding order, data rows, and valid map together.
  $built = $query instanceof stdClass ? $query : null;
  if (is_array($param_types)) {
    $options = [...$param_types, ...$options];
    $param_types = "";
  }
  if ($built) {
    $query = (string) ($built->query ?? "");
    $param_types = (string) ($built->param_types ?? "");
    $param_values = is_array($built->param_values ?? null) ? $built->param_values : [];
    $param_data = is_array($built->params ?? null) ? $built->params : [];
    $valid = is_array($built->valid ?? null) ? $built->valid : [];
    $fields = is_array($built->field_keys ?? null) ? $built->field_keys : [];
    if (!count($fields) && is_array($built->fields ?? null))
      foreach ($valid as $field => $definition)
        if (in_array($definition["column"] ?? null, $built->fields, true))
          $fields[] = $field;
  } elseif (count($fields) && count($valid)) {
    // Legacy calls still need the builder's valid-map order to match SQL placeholders.
    $requested_fields = array_values(array_unique($fields));
    $ordered_fields = [];
    foreach ($valid as $field => $definition)
      if (in_array($field, $requested_fields, true))
        $ordered_fields[] = $field;
    if (count($ordered_fields) === count($requested_fields))
      $fields = $ordered_fields;
  }

  // Defaults preserve legacy responses; callers opt into modern empty/no-op behavior.
  $throw = (bool) ($options["throw"] ?? false);
  $fail_fast = $throw || (bool) ($options["fail_fast"] ?? false);
  $allow_empty = (bool) ($options["allow_empty"] ?? false);
  $allow_noop = (bool) ($options["allow_noop"] ?? false);
  $dev = ($_ENV["APP_ENV"] ?? "PROD") === "DEV";
  // Throw mode preserves the original exception for caller-owned transaction rollbacks.
  $fail = function (Throwable $error, string $fallback) use ($mysqli, $return, $throw, $dev): stdClass {
    if ($throw)
      throw $error;
    $return->status = 400;
    $return->error = true;
    $return->errors = max(1, $return->errors);
    $return->errno = (int) $error->getCode() ?: (int) ($mysqli->errno ?? 0);
    $return->message = $dev ? $error->getMessage() : $fallback;
    return $return;
  };

  if ($built && ($built->error ?? false))
    return $fail(new InvalidArgumentException($built->message ?: "Invalid built query."), "Invalid query.");
  // mysqli accepts one bind letter per argument (integer, double, string or blob). An empty string is valid for a query with no parameters.
  if (strspn($param_types, "idsb") !== strlen($param_types))
    return $fail(new InvalidArgumentException("Invalid SQL parameter types."), "Invalid query parameters.");
  // Read only the opening SQL keyword, even when the next character is a parenthesis.
  $methods = ["INSERT" => "C", "SELECT" => "R", "UPDATE" => "U", "DELETE" => "D"];
  if (!preg_match('/^\s*(\w+)/', $query, $matches) || !isset($methods[strtoupper($matches[1])]))
    return $fail(new InvalidArgumentException("Invalid query method."), "Invalid query method.");
  $return->method = $methods[strtoupper($matches[1])];
  $sql = null;
  $phase = "preparation";

  try {
    $sql = $mysqli->prepare($query);
    if (!$sql)
      throw new RuntimeException((string) ($mysqli->error ?? "Invalid query."), (int) ($mysqli->errno ?? 0));
    $phase = "execution";

    // Validate the complete binding contract before MySQLi receives any values.
    $bind = function (array $values) use ($mysqli, $sql, $param_types): void {
      if (strlen($param_types) !== count($values))
        throw new InvalidArgumentException("SQL parameter count does not match the parameter types.");
      if ($param_types !== "" && !$sql->bind_param($param_types, ...$values))
        throw new RuntimeException((string) ($mysqli->error ?? "Could not bind query parameters."), (int) ($mysqli->errno ?? 0));
    };
    $execution_error = function (string $fallback = "Query execution failed.") use ($mysqli): RuntimeException {
      $message = trim((string) ($mysqli->error ?? ""));
      return new RuntimeException($message !== "" ? $message : $fallback, (int) ($mysqli->errno ?? 0));
    };

    // SELECT returns all rows; allow_empty controls whether an empty result is an error.
    if ($return->method === "R") {
      $bind($param_values);
      if (!$sql->execute())
        throw $execution_error();
      $result = $sql->get_result();
      if ($result === false)
        throw $execution_error("Could not read query results.");
      while ($row = $result->fetch_assoc())
        $return->data[] = $row;
      $return->rows = count($return->data);
      if (!$return->rows && !$allow_empty)
        throw new RuntimeException("No data found.");
      $return->successes = 1;
      $return->message = "Query successful.";
    } else {
      // INSERT supports batches; UPDATE is intentionally limited to one data row.
      $rows = [null];
      if (in_array($return->method, ["C", "U"], true) && count($param_data))
        $rows = array_values($param_data);
      if ($return->method === "U" && count($rows) > 1)
        throw new InvalidArgumentException("UPDATE queries accept one data row.");

      $query_messages = [];
      foreach ($rows as $index => $data) {
        try {
          $values = [];
          if ($data !== null) {
            if (!is_array($data))
              throw new InvalidArgumentException("Invalid SQL data at index {$index}.");
            foreach ($fields as $field) {
              if (!array_key_exists($field, $valid) || !array_key_exists($field, $data))
                throw new InvalidArgumentException("Missing SQL field {$field} at index {$index}.");
              $values[] = $data[$field];
            }
          }
          // Mutation field values precede the WHERE-condition values in the built SQL.
          $values = [...$values, ...$param_values];
          $bind($values);
          if (!$sql->execute())
            throw $execution_error();
          $affected = (int) $sql->affected_rows;
          if ($affected < 0)
            throw $execution_error();
          // A zero-row UPDATE/DELETE is configurable because it can mean no change or no match.
          if (in_array($return->method, ["U", "D"], true) && $affected === 0 && !$allow_noop)
            throw new RuntimeException("No matching row was changed.", 999);

          $return->successes++;
          $return->affected_rows += $affected;
          if ($return->method === "C") {
            $return->insert_id = (int) ($sql->insert_id ?? 0);
            $return->insert_ids[] = $return->insert_id;
          }
          $label = count($rows) > 1 ? "{$index}= " : "";
          $query_messages[] = "{$label}Query successful." . ($dev ? " ({$affected} rows)" : "");
        } catch (Throwable $error) {
          // Non-throw mode retains legacy partial-batch reporting; fail_fast stops at first error.
          if ($throw)
            throw $error;
          $return->errors++;
          $errno = (int) $error->getCode() ?: (int) ($mysqli->errno ?? 0);
          if (!$return->errno)
            $return->errno = $errno;
          $label = count($rows) > 1 ? "{$index}= " : "";
          $query_messages[] = "{$label}Query failed." . ($dev ? " {$errno} = {$error->getMessage()}" : "");
          if ($fail_fast)
            break;
        }
      }

      $return->affected = $return->affected_rows;
      if ($return->errors) {
        $return->status = $return->successes ? 207 : 400;
        $return->error = !$return->successes;
        $return->message = "Queries executed with errors." . PHP_EOL;
      }
      $return->message .= implode(PHP_EOL, $query_messages);
    }
  } catch (Throwable $error) {
    return $fail($error, "Something went wrong in query {$phase}.");
  } finally {
    // Always release the prepared statement, including when throw mode propagates an error.
    if ($sql)
      $sql->close();
  }

  // Return the result object with status, message, and data
  return $return;
}

// ===== COMMON & MISC FUNCTIONS =====

/**
 * Normalizes a string by removing non-alphanumeric characters, double spaces and converting to lowercase.
 * @param string $str The string to normalize.
 * @param string $mode Characters mode: uppercase, lowercase or leave it.
 * @param array $valid Special characters allowed in the string.
 * @return string The normalized string.
 */
function normalize_string(string $str, string $mode = "", array $valid = []): string
{
  $str = preg_replace("/[^a-zA-Z0-9 " . implode("", $valid) . "]/", "", $str); // Remove non-alphanumeric characters except spaces
  $str = preg_replace("/\s+/", " ", $str); // Replace multiple spaces with a single space
  $str = trim($str); // Trim leading and trailing spaces
  switch (strtolower($mode)) {
    case "low":
    case "lower":
    case "lowercase":
      return strtolower($str); // Convert to lowercase
    case "up":
    case "upper":
    case "uppercase":
      return strtoupper($str); // Convert to uppercase
    default:
      return $str;
  }
}

/**
 * Enables progressive rendering by flushing all existing output buffers, forcing PHP to automatically flush after every output call (echo, print, etc.).
 * ⚠️ - This function MUST be called AFTER headers have already been sent.
 * @return void
 */
function enable_progressive_rendering(): void
{
  while (ob_get_level() > 0)
    ob_end_flush();
  ob_implicit_flush(true);
}

/** 
 * Redirects the user to a specified location and terminates the script.
 * @param string $location The URL or path to redirect to.
 * @param int $status HTTP redirect status.
 * @return void
 */
function change_location(string $location, int $status = 307): void
{
  if ($status < 300 || $status > 399)
    $status = 307;
  while (ob_get_level() > 0)
    ob_end_clean();
  http_response_code($status);
  header("Location: {$location}");
  exit;
}

/** 
 * Logs a message to the browser's console using JavaScript.
 * @param string $message The message to log.
 * @return void
 */
function console_log(string $message): void
{
?>
  <script>
    console.log(<?= js_encode($message) ?>);
  </script>
<?php
}

/** 
 * Logs a warning message to the browser's console using JavaScript.
 * @param string $message The message to log.
 * @return void
 */
function console_warn(string $message): void
{
?>
  <script>
    console.warn(<?= js_encode($message) ?>);
  </script>
<?php
}

/** 
 * Logs an error message to the browser's console using JavaScript.
 * @param string $message The message to log.
 * @return void
 */
function console_error(string $message): void
{
?>
  <script>
    console.error(<?= js_encode($message) ?>);
  </script>
<?php
}

/** 
 * Triggers an error page and terminates the script.
 * @param int $status The HTTP status code to send.
 * @param string $message The error message to display.
 * @param string $error_file The path to the error file to include.
 * @return void
 */
function error_crash(int $status, string $message, ?string $error_file = null): void
{
  global $TO_HOME;
  $error_files = array_filter([$error_file, "{$TO_HOME}/_error.php", "{$TO_HOME}/spa.php/_error.php", "{$TO_HOME}/../_error.php"]);
  $error_file = null;
  foreach ($error_files as $candidate)
    if (is_file($candidate)) {
      $error_file = $candidate;
      break;
    }
  while (ob_get_level() > 0)
    ob_end_clean();
  ob_start();
  console_warn("App crashed ({$status}): {$message}");
  error_log("App crashed ({$status}): {$message}");
  $_GET["e"] = $status;
  $_POST["custom_error_message"] = $message;
  http_response_code($status);
  if (!$error_file)
    die("HTTP {$status}");
  require_once $error_file;
  while (ob_get_level() > 0)
    ob_end_flush();
  exit;
}

/** 
 * Suppresses all error reporting by setting error reporting level to 0 and disabling error display.
 * @return void
 */
function suppress_errors(): void
{
  error_reporting(0);
  ini_set("display_errors", 0);
}

// ===== HTML OUTPUT =====

/** 
 * Escapes HTML characters in a string to prevent XSS attacks.
 * @param mixed $input The input to escape.
 * @param bool $multiline Converts line breaks to <br> elements.
 * @return string The escaped string.
 */
function escape_html($input, $multiline = false): string
{
  $output = htmlspecialchars((string) $input, ENT_QUOTES | ENT_SUBSTITUTE, "UTF-8", false);
  if ($multiline)
    $output = nl2br($output);
  return $output;
}

/**
 * Returns a boolean if a string is a valid JSON.
 * @param mixed $json The data check.
 * @return bool Wether if the input is a valid JSON or not.
 */
function check_json($json): bool
{
  if (!is_string($json))
    return false;
  json_decode($json);
  return json_last_error() === JSON_ERROR_NONE;
}

/** 
 * Outputs data as a JSON-encoded string.
 * @param mixed $json The data to encode and print as JSON.
 * @return void
 */
function print_json($json): void
{
  echo json_encode(check_json($json) ? json_decode($json, true) : $json, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
}

/** 
 * Sends a JSON response and terminates the script. (Ideally called before sending headers)
 * @param mixed $json The data to encode and send as JSON.
 * @param bool $rm_ob Whether it discards existing output buffers before sending JSON.
 * @return void
 */
function exit_json($json, bool $rm_ob = false): void
{
  if ($rm_ob)
    while (ob_get_level() > 0)
      ob_end_clean();
  if (!headers_sent())
    header("Content-Type: application/json");
  print_json($json);
  while (ob_get_level() > 0)
    ob_end_flush();
  exit;
}

/** 
 * Generates a random alphanumeric string of a specified length.
 * @param int $length The length of the random string.
 * @return string The generated random string.
 */
function random_string($length): string
{
  $string = "";
  $char = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890abcdefghijklmnopqrstuvwxyz";
  $length = max(0, (int) $length);
  $max = strlen($char) - 1;
  for ($i = 0; $i < $length; $i++)
    $string .= $char[random_int(0, $max)];
  return $string;
}

/** 
 * Displays a Bootstrap modal with a customizable message and actions.
 * @param string $state The state of the modal (e.g., success, danger, info, warning).
 * @param string $title The title of the modal.
 * @param string $message The message to display in the modal.
 * @param bool $hideCancelBtn Whether to hide the cancel button.
 * @param string $redirect The URL to redirect to when "OK" is clicked.
 * @return void
 */
function show_modal_back($state = "success", $title = "INFO.", $message = "Message.", $hideCancelBtn = false, $redirect = "javascript:destroy_modal_back();"): void
{
?>
  <div id="modal_back" class="modal fade" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-labelledby="staticBackdropLabel">
    <div id="modal_back_container" class="modal-dialog modal-dialog-scrollable">
      <div class="modal-content">
        <div id="modal_back_title" class="modal-header m-0 fs-5 alert alert-<?= $state ?>"><?= $title ?></div>
        <div id="modal_back_body" class="modal-body text-dark"><?= $message ?></div>
        <div class="modal-footer">
          <a id="modal_back_back" class="btn btn-dark" href="javascript:destroy_modal_back();" onclick="javascript:destroy_modal_back();">CANCEL</a>
          <a id="modal_back_ok" class="btn btn-success" href="<?= $redirect ?>">OK</a>
        </div>
      </div>
    </div>
  </div>
  <script>
    "use strict";

    function destroy_modal_back() {
      // Capture this node so delayed cleanup cannot remove a replacement with the same ID.
      const modal = $("#modal_back");
      modal.modal("hide");
      setTimeout(() => {
        if (!modal[0] || !modal[0].isConnected) return;
        if (window.byFont && typeof window.byFont.destroy === "function") window.byFont.destroy(modal[0]);
        modal.remove();
      }, 999);
    }
    $(() => {
      $("#modal_back_back").toggleClass("d-none", <?= js_encode((bool) $hideCancelBtn) ?>);
      $("#modal_back_container").toggleClass("modal-dialog-centered", window.matchMedia("(width < 62rem)").matches);
      $("#modal_back").modal("show");
    });
  </script>
<?php
}

/**
 * Returns the MIME type of a file based on its extension.
 * @param string $filename The name of the file.
 * @return string The MIME type of the file, or "application/octet-stream" if unknown.
 */
function get_mime_type(string $filename): string
{
  $mime = [
    'aac' => 'audio/aac',
    'abw' => 'application/x-abiword',
    'apng' => 'image/apng',
    'arc' => 'application/x-freearc',
    'avif' => 'image/avif',
    'avi' => 'video/x-msvideo',
    'azw' => 'application/vnd.amazon.ebook',
    'bin' => 'application/octet-stream',
    'bmp' => 'image/bmp',
    'bz' => 'application/x-bzip',
    'bz2' => 'application/x-bzip2',
    'cda' => 'application/x-cdf',
    'conf' => 'text/plain',
    'csh' => 'application/x-csh',
    'css' => 'text/css',
    'csv' => 'text/csv',
    'def' => 'text/plain',
    'doc' => 'application/msword',
    'dot' => 'application/msword',
    'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'eot' => 'application/vnd.ms-fontobject',
    'epub' => 'application/epub+zip',
    'gz' => 'application/gzip',
    'gif' => 'image/gif',
    'htm' => 'text/html',
    'html' => 'text/html',
    'ico' => 'image/vnd.microsoft.icon',
    'ics' => 'text/calendar',
    'ifb' => 'text/calendar',
    'in' => 'text/plain',
    'jar' => 'application/java-archive',
    'jpe' => 'image/jpeg',
    'jfif' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'jpg' => 'image/jpeg',
    'js' => 'text/javascript',
    'json' => 'application/json',
    'jsonld' => 'application/ld+json',
    'kar' => 'audio/midi',
    'list' => 'text/plain',
    'log' => 'text/plain',
    'm1v' => 'video/mpeg',
    'm2a' => 'audio/mpeg',
    'm2t' => 'video/mp2t',
    'm2ts' => 'video/mp2t',
    'm2v' => 'video/mpeg',
    'm3a' => 'audio/mpeg',
    'm4a' => 'audio/mp4',
    'md' => 'text/markdown',
    'mid' => 'audio/midi',
    'midi' => 'audio/midi',
    'mjs' => 'text/javascript',
    'mp2' => 'audio/mpeg',
    'mp2a' => 'audio/mpeg',
    'mp3' => 'audio/mpeg',
    'mp4' => 'video/mp4',
    'mp4a' => 'audio/mp4',
    'mp4v' => 'video/mp4',
    'mpe' => 'video/mpeg',
    'mpeg' => 'video/mpeg',
    'mpg' => 'video/mpeg',
    'mpg4' => 'video/mp4',
    'mpga' => 'audio/mpeg',
    'mpkg' => 'application/vnd.apple.installer+xml',
    'mts' => 'video/mp2t',
    'odp' => 'application/vnd.oasis.opendocument.presentation',
    'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
    'odt' => 'application/vnd.oasis.opendocument.text',
    'oga' => 'audio/ogg',
    'ogg' => 'audio/ogg',
    'ogv' => 'video/ogg',
    'ogx' => 'application/ogg',
    'opus' => 'audio/ogg',
    'otf' => 'font/otf',
    'pdf' => 'application/pdf',
    'php' => 'application/x-httpd-php',
    'pjp' => 'image/jpeg',
    'pjpeg' => 'image/jpeg',
    'png' => 'image/png',
    'pot' => 'application/vnd.ms-powerpoint',
    'pps' => 'application/vnd.ms-powerpoint',
    'ppt' => 'application/vnd.ms-powerpoint',
    'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'rar' => 'application/vnd.rar',
    'rmi' => 'audio/midi',
    'rtf' => 'application/rtf',
    'sh' => 'application/x-sh',
    'spx' => 'audio/ogg',
    'svg' => 'image/svg+xml',
    'svgz' => 'image/svg+xml',
    'tar' => 'application/x-tar',
    'text' => 'text/plain',
    'tif' => 'image/tiff',
    'tiff' => 'image/tiff',
    'ts' => 'video/mp2t',
    'ttf' => 'font/ttf',
    'txt' => 'text/plain',
    'vsd' => 'application/vnd.visio',
    'wav' => 'audio/wav',
    'weba' => 'audio/webm',
    'webm' => 'video/webm',
    'webmanifest' => 'application/manifest+json',
    'webp' => 'image/webp',
    'woff' => 'font/woff',
    'woff2' => 'font/woff2',
    'xht' => 'application/xhtml+xml',
    'xhtml' => 'application/xhtml+xml',
    'xla' => 'application/vnd.ms-excel',
    'xlc' => 'application/vnd.ms-excel',
    'xlm' => 'application/vnd.ms-excel',
    'xls' => 'application/vnd.ms-excel',
    'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'xlt' => 'application/vnd.ms-excel',
    'xlw' => 'application/vnd.ms-excel',
    'xml' => 'application/xml',
    'xsl' => 'application/xml',
    'xul' => 'application/vnd.mozilla.xul+xml',
    'zip' => 'application/zip',
    '3g2' => 'video/3gpp2',
    '3gp' => 'video/3gpp',
    '7z' => 'application/x-7z-compressed'
  ];

  $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

  return $mime[$extension] ?? 'application/octet-stream';
}

/**
 * Returns a valid file extension for a MIME type.
 *
 * If a filename is provided and its extension is valid for the MIME type,
 * that extension is preserved. Otherwise, the preferred extension is returned.
 *
 * @param string $mime_type The MIME type of the file.
 * @param string|null $filename The original filename.
 * @return string|null A valid file extension, or null if unknown.
 */
function get_file_extension(string $mime_type, ?string $filename = null): ?string
{
  $extensions = [
    'audio/aac' => ['aac'],
    'application/x-abiword' => ['abw'],
    'image/apng' => ['apng'],
    'application/x-freearc' => ['arc'],
    'application/x-arc' => ['arc'],
    'image/avif' => ['avif'],
    'video/x-msvideo' => ['avi'],
    'video/avi' => ['avi'],
    'video/msvideo' => ['avi'],
    'application/vnd.amazon.ebook' => ['azw'],
    'application/octet-stream' => ['bin'],
    'image/bmp' => ['bmp'],
    'image/x-ms-bmp' => ['bmp'],
    'application/x-bzip' => ['bz'],
    'application/x-bzip2' => ['bz2'],
    'application/x-cdf' => ['cda'],
    'application/x-csh' => ['csh'],
    'text/css' => ['css'],
    'text/csv' => ['csv'],
    'application/csv' => ['csv'],
    'application/msword' => ['doc', 'dot'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => ['docx'],
    'application/vnd.ms-fontobject' => ['eot'],
    'application/epub+zip' => ['epub'],
    'application/gzip' => ['gz'],
    'application/x-gzip' => ['gz'],
    'image/gif' => ['gif'],
    'text/html' => ['html', 'htm'],
    'image/vnd.microsoft.icon' => ['ico'],
    'image/x-icon' => ['ico'],
    'image/ico' => ['ico'],
    'image/icon' => ['ico'],
    'application/ico' => ['ico'],
    'application/x-ico' => ['ico'],
    'text/calendar' => ['ics', 'ifb'],
    'application/ics' => ['ics', 'ifb'],
    'application/java-archive' => ['jar'],
    'application/x-java-archive' => ['jar'],
    'image/jpeg' => ['jpg', 'jpeg', 'jpe', 'jfif', 'pjpeg', 'pjp'],
    'image/pjpeg' => ['jpg', 'jpeg', 'jpe', 'jfif', 'pjpeg', 'pjp'],
    'application/json' => ['json'],
    'text/json' => ['json'],
    'application/ld+json' => ['jsonld'],
    'text/javascript' => ['js', 'mjs'],
    'application/javascript' => ['js', 'mjs'],
    'application/x-javascript' => ['js', 'mjs'],
    'text/ecmascript' => ['js', 'mjs'],
    'application/ecmascript' => ['js', 'mjs'],
    'audio/mp4' => ['m4a', 'mp4a'],
    'audio/x-m4a' => ['m4a', 'mp4a'],
    'text/markdown' => ['md'],
    'text/x-markdown' => ['md'],
    'audio/midi' => ['midi', 'mid', 'kar', 'rmi'],
    'audio/x-midi' => ['midi', 'mid', 'kar', 'rmi'],
    'audio/mpeg' => ['mp3', 'mpga', 'mp2', 'mp2a', 'm2a', 'm3a'],
    'audio/mp3' => ['mp3', 'mpga', 'mp2', 'mp2a', 'm2a', 'm3a'],
    'audio/x-mp3' => ['mp3', 'mpga', 'mp2', 'mp2a', 'm2a', 'm3a'],
    'audio/x-mpeg' => ['mp3', 'mpga', 'mp2', 'mp2a', 'm2a', 'm3a'],
    'video/mp4' => ['mp4', 'mp4v', 'mpg4'],
    'application/mp4' => ['mp4', 'mp4v', 'mpg4'],
    'video/mpeg' => ['mpeg', 'mpg', 'mpe', 'm1v', 'm2v'],
    'application/vnd.apple.installer+xml' => ['mpkg'],
    'application/vnd.oasis.opendocument.presentation' => ['odp'],
    'application/vnd.oasis.opendocument.spreadsheet' => ['ods'],
    'application/vnd.oasis.opendocument.text' => ['odt'],
    'audio/ogg' => ['ogg', 'oga', 'opus', 'spx'],
    'application/x-ogg' => ['ogg', 'oga', 'ogv', 'ogx', 'opus', 'spx'],
    'video/ogg' => ['ogv'],
    'application/ogg' => ['ogx', 'ogg', 'oga', 'ogv', 'opus', 'spx'],
    'font/otf' => ['otf'],
    'application/x-font-opentype' => ['otf'],
    'application/pdf' => ['pdf'],
    'application/x-pdf' => ['pdf'],
    'application/x-httpd-php' => ['php'],
    'text/x-php' => ['php'],
    'image/png' => ['png'],
    'image/x-png' => ['png'],
    'application/vnd.ms-powerpoint' => ['ppt', 'pps', 'pot'],
    'application/vnd.openxmlformats-officedocument.presentationml.presentation' => ['pptx'],
    'application/vnd.rar' => ['rar'],
    'application/x-rar' => ['rar'],
    'application/x-rar-compressed' => ['rar'],
    'application/rtf' => ['rtf'],
    'text/rtf' => ['rtf'],
    'application/x-sh' => ['sh'],
    'text/x-shellscript' => ['sh'],
    'image/svg+xml' => ['svg', 'svgz'],
    'image/svg' => ['svg', 'svgz'],
    'application/x-tar' => ['tar'],
    'image/tiff' => ['tiff', 'tif'],
    'image/x-tiff' => ['tiff', 'tif'],
    'video/mp2t' => ['ts', 'm2t', 'm2ts', 'mts'],
    'font/ttf' => ['ttf'],
    'application/x-font-ttf' => ['ttf'],
    'text/plain' => ['txt', 'text', 'conf', 'def', 'list', 'log', 'in'],
    'application/vnd.visio' => ['vsd'],
    'audio/wav' => ['wav'],
    'audio/x-wav' => ['wav'],
    'audio/vnd.wave' => ['wav'],
    'audio/wave' => ['wav'],
    'audio/webm' => ['weba'],
    'video/webm' => ['webm'],
    'application/manifest+json' => ['webmanifest'],
    'image/webp' => ['webp'],
    'font/woff' => ['woff'],
    'application/font-woff' => ['woff'],
    'application/x-font-woff' => ['woff'],
    'font/woff2' => ['woff2'],
    'application/font-woff2' => ['woff2'],
    'application/xhtml+xml' => ['xhtml', 'xht'],
    'application/vnd.ms-excel' => ['xls', 'xlm', 'xla', 'xlc', 'xlt', 'xlw'],
    'application/msexcel' => ['xls', 'xlm', 'xla', 'xlc', 'xlt', 'xlw'],
    'application/x-msexcel' => ['xls', 'xlm', 'xla', 'xlc', 'xlt', 'xlw'],
    'application/x-ms-excel' => ['xls', 'xlm', 'xla', 'xlc', 'xlt', 'xlw'],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => ['xlsx'],
    'application/xml' => ['xml', 'xsl'],
    'text/xml' => ['xml', 'xsl'],
    'application/vnd.mozilla.xul+xml' => ['xul'],
    'application/zip' => ['zip'],
    'application/x-zip' => ['zip'],
    'application/x-zip-compressed' => ['zip'],
    'video/3gpp' => ['3gp'],
    'audio/3gpp' => ['3gp'],
    'video/3gpp2' => ['3g2'],
    'audio/3gpp2' => ['3g2'],
    'application/x-7z-compressed' => ['7z']
  ];

  $mime_type = strtolower(trim(explode(';', $mime_type, 2)[0]));

  if (!isset($extensions[$mime_type]))
    return null;

  if ($filename !== null) {
    $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
    if ($extension !== '' && in_array($extension, $extensions[$mime_type], true))
      return $extension;
  }

  return $extensions[$mime_type][0];
}
