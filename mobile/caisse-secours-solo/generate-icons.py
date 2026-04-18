#!/usr/bin/env python3
"""
Generate placeholder app icons for different flavors.
Icons are generated in different sizes for different screen densities.
"""

import os
import sys
from PIL import Image, ImageDraw, ImageFont

def generate_icon(flavor, size, dpi):
    """Generate a piggy bank icon for the given flavor."""

    # Colors
    if flavor == "normal":
        color_bg = (255, 200, 87)  # Golden yellow
        color_text = (70, 70, 70)  # Dark gray
        circle_color = (255, 152, 0)  # Orange
    else:  # staging
        color_bg = (189, 189, 189)  # Gray
        color_text = (255, 255, 255)  # White
        circle_color = (100, 100, 100)  # Dark gray

    # Create image
    img = Image.new('RGBA', (size, size), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)

    # Draw piggy bank (simplified geometric shape)
    margin = size // 8
    body_left = margin + size // 4
    body_top = margin + size // 6
    body_width = size - (margin * 2) - size // 4
    body_height = size // 2

    # Body (rounded rectangle-like shape)
    draw.ellipse(
        [body_left, body_top, body_left + body_width, body_top + body_height],
        fill=color_bg,
        outline=color_text,
        width=max(1, size // 64)
    )

    # Snout (small circle on the left)
    snout_x = body_left - size // 10
    snout_y = body_top + body_height // 3
    snout_size = size // 8
    draw.ellipse(
        [snout_x, snout_y, snout_x + snout_size, snout_y + snout_size],
        fill=color_bg,
        outline=color_text,
        width=max(1, size // 64)
    )

    # Coin slot on top (rectangle)
    slot_left = body_left + body_width // 2 - size // 16
    slot_top = body_top - size // 12
    slot_width = size // 8
    slot_height = size // 12
    draw.rectangle(
        [slot_left, slot_top, slot_left + slot_width, slot_top + slot_height],
        fill=circle_color,
        outline=color_text,
        width=max(1, size // 64)
    )

    # Legs (two small rectangles at the bottom)
    leg_height = size // 8
    leg_width = size // 16
    leg_y = body_top + body_height

    # Left leg
    leg1_x = body_left + body_width // 4 - leg_width // 2
    draw.rectangle(
        [leg1_x, leg_y, leg1_x + leg_width, leg_y + leg_height],
        fill=color_bg,
        outline=color_text,
        width=max(1, size // 64)
    )

    # Right leg
    leg2_x = body_left + body_width * 3 // 4 - leg_width // 2
    draw.rectangle(
        [leg2_x, leg_y, leg2_x + leg_width, leg_y + leg_height],
        fill=color_bg,
        outline=color_text,
        width=max(1, size // 64)
    )

    # Tail (small circle on the right)
    tail_x = body_left + body_width - size // 12
    tail_y = body_top + body_height // 2 - size // 16
    tail_size = size // 12
    draw.ellipse(
        [tail_x, tail_y, tail_x + tail_size, tail_y + tail_size],
        fill=color_bg,
        outline=color_text,
        width=max(1, size // 64)
    )

    return img

def create_icons():
    """Create icons for all flavors and densities."""

    # Define sizes for different densities
    # ldpi: 36x36, mdpi: 48x48, hdpi: 72x72, xhdpi: 96x96, xxhdpi: 144x144, xxxhdpi: 192x192
    sizes = {
        'mipmap-hdpi': 72,
        'mipmap-xhdpi': 96,
        'mipmap-xxhdpi': 144,
        'mipmap-xxxhdpi': 192,
    }

    base_path = os.path.dirname(os.path.abspath(__file__))
    android_path = os.path.join(base_path, 'mobile', 'caisse-secours-solo', 'android', 'app', 'src')

    if not os.path.exists(android_path):
        android_path = os.path.join(base_path, 'android', 'app', 'src')

    if not os.path.exists(android_path):
        print(f"Error: Could not find android/app/src directory")
        print(f"Searched in: {android_path}")
        return False

    flavors = ['normal', 'staging']

    for flavor in flavors:
        print(f"\nGenerating icons for '{flavor}' flavor...")

        for density, size in sizes.items():
            icon_dir = os.path.join(android_path, flavor, 'res', density)

            # Create directory if it doesn't exist
            os.makedirs(icon_dir, exist_ok=True)

            # Generate and save icon
            icon = generate_icon(flavor, size, density)
            icon_path = os.path.join(icon_dir, 'ic_launcher_foreground.png')
            icon.save(icon_path, 'PNG')

            print(f"  [OK] Created {density}/{size}x{size} icon")

    print("\n[SUCCESS] All icons generated successfully!")
    return True

if __name__ == '__main__':
    success = create_icons()
    sys.exit(0 if success else 1)
