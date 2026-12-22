module ApplicationHelper
  def sort_icon(column, current_sort, current_direction)
    if column == current_sort
      icon = current_direction == "asc" ? "fa-arrow-up" : "fa-arrow-down"
      tag.i("", class: "fa-solid #{icon} fa-xs ms-1")
    else
      tag.i("", class: "fa-solid fa-sort fa-xs ms-1 opacity-50")
    end
  end

  def next_direction(column, current_sort, current_direction)
    column == current_sort && current_direction == "asc" ? "desc" : "asc"
  end

  def app_background_class
    color = user_signed_in? ? current_user.background_color : "white"
    "app-background-#{color}"
  end
end
